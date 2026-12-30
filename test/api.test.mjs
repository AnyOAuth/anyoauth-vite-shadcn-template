import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.mjs';
import { hashApiKey } from '../server/lib/keys.mjs';
import { createFakeD1 } from './helpers/fake-d1.mjs';

const origin = 'http://localhost:5173';

const PROFILES = {
  alice: {
    subject: 'sub_alice',
    provider: 'google',
    providerSubject: 'google_alice',
    name: 'Alice Anderson',
    username: 'alice',
    email: 'alice@example.com',
    emailVerified: true,
    avatarUrl: null,
  },
  bob: {
    subject: 'sub_bob',
    provider: 'github',
    providerSubject: 'github_bob',
    name: 'Bob Brown',
    username: 'bob',
    email: 'bob@example.com',
    emailVerified: false,
    avatarUrl: null,
  },
};

/**
 * Stand-in for the AnyOAuth managed handler: the session is simply `Cookie: test_session=<who>`.
 * This exercises the Hono routes and D1 logic without AnyOAuth credentials or network access.
 */
function fakeAuth() {
  return {
    async handle() {
      return new Response(null, { status: 404 });
    },
    async getProfile(request) {
      const cookie = request.headers.get('cookie') ?? '';
      const match = /test_session=(alice|bob)/.exec(cookie);
      return match ? PROFILES[match[1]] : null;
    },
  };
}

const db = createFakeD1();
const env = {
  APP_ORIGIN: origin,
  ANYOAUTH_CLIENT_ID: 'prj_test',
  ANYOAUTH_CLIENT_SECRET: 'test_secret_that_is_long_enough_for_derivation',
  DB: db,
};
const app = createApp({ auth: fakeAuth });

async function call(path, { method = 'GET', who, body, headers = {} } = {}) {
  const init = {
    method,
    headers: {
      ...(who ? { Cookie: `test_session=${who}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(method === 'GET' ? {} : { Origin: origin }),
      ...headers,
    },
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  };
  const response = await app.fetch(new Request(`${origin}${path}`, init), env);
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    body: text ? JSON.parse(text) : null,
  };
}

let aliceProject;
let aliceSecondProject;
let aliceKey;

test('GET /api/me is 401 without a session profile', async () => {
  const { status, body, headers } = await call('/api/me');
  assert.equal(status, 401);
  assert.deepEqual(body, { error: 'unauthorized' });
  assert.match(headers.get('cache-control') ?? '', /no-store/);
});

test('GET /api/me returns the AnyOAuth profile and upserts the D1 user on first call', async () => {
  const first = await call('/api/me', { who: 'alice' });
  assert.equal(first.status, 200);
  assert.equal(first.body.profile.subject, 'sub_alice');
  assert.equal(first.body.user.subject, 'sub_alice');
  assert.equal(first.body.user.email, 'alice@example.com');
  assert.equal(first.body.user.emailVerified, true);
  assert.equal(first.body.user.loginCount, 1);

  const second = await call('/api/me', { who: 'alice' });
  assert.equal(second.body.user.id, first.body.user.id, 'the same D1 row is reused by subject');
  assert.equal(second.body.user.loginCount, 1, 'ensureUserId does not increment login_count');
  assert.equal(db.dump().users.length, 1);
});

test('projects: create, unique slug, list, read, update and validation', async () => {
  const created = await call('/api/projects', {
    who: 'alice',
    method: 'POST',
    body: { name: '  Acme   Website ', description: ' Marketing site ' },
  });
  assert.equal(created.status, 201);
  aliceProject = created.body.project;
  assert.equal(aliceProject.name, 'Acme Website');
  assert.equal(aliceProject.slug, 'acme-website');
  assert.equal(aliceProject.description, 'Marketing site');
  assert.equal(aliceProject.ownerId, created.body.project.ownerId);
  assert.equal(aliceProject.activeApiKeys, 0);

  // Same name again -> unique slug for this owner.
  const second = await call('/api/projects', {
    who: 'alice',
    method: 'POST',
    body: { name: 'Acme Website' },
  });
  assert.equal(second.status, 201);
  aliceSecondProject = second.body.project;
  assert.equal(aliceSecondProject.slug, 'acme-website-2');

  const list = await call('/api/projects', { who: 'alice' });
  assert.equal(list.status, 200);
  assert.equal(list.body.projects.length, 2);

  const detail = await call(`/api/projects/${aliceProject.id}`, { who: 'alice' });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.project.id, aliceProject.id);
  assert.deepEqual(detail.body.apiKeys, []);

  const updated = await call(`/api/projects/${aliceProject.id}`, {
    who: 'alice',
    method: 'PATCH',
    body: { name: 'Acme Platform', description: 'Updated description' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.project.name, 'Acme Platform');
  assert.equal(updated.body.project.description, 'Updated description');
  assert.equal(updated.body.project.slug, 'acme-website', 'slug stays stable when renamed');

  const blank = await call('/api/projects', { who: 'alice', method: 'POST', body: { name: '   ' } });
  assert.equal(blank.status, 400);
  assert.equal(blank.body.error, 'validation_error');
  assert.match(blank.body.message, /required/i);

  const tooLong = await call('/api/projects', { who: 'alice', method: 'POST', body: { name: 'x'.repeat(81) } });
  assert.equal(tooLong.status, 400);
  assert.match(tooLong.body.message, /80 characters/);

  const badJson = await call('/api/projects', { who: 'alice', method: 'POST', body: '{"name":' });
  assert.equal(badJson.status, 400);
  assert.deepEqual(badJson.body, { error: 'invalid_json' });
});

test('API keys: the raw secret is returned once and only a hash + prefix are stored', async () => {
  const created = await call(`/api/projects/${aliceProject.id}/keys`, {
    who: 'alice',
    method: 'POST',
    body: { name: 'Production' },
  });
  assert.equal(created.status, 201);
  aliceKey = created.body.apiKey;
  const secret = created.body.secret;
  assert.match(secret, /^ao_live_[0-9a-f]{48}$/);
  assert.equal(aliceKey.name, 'Production');
  assert.equal(aliceKey.prefix, secret.slice(0, 16));
  assert.equal(aliceKey.revokedAt, null);
  assert.equal(aliceKey.keyHash, undefined, 'the hash is never returned to the client');
  assert.equal(JSON.stringify(created.body).includes('key_hash'), false);

  const stored = db.dump().apiKeys.find((key) => key.id === aliceKey.id);
  assert.equal(stored.key_hash, await hashApiKey(secret));
  assert.equal(stored.prefix, secret.slice(0, 16));
  assert.equal(JSON.stringify(stored).includes(secret), false, 'the raw key is not stored anywhere');

  const detail = await call(`/api/projects/${aliceProject.id}`, { who: 'alice' });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.apiKeys.length, 1);
  assert.equal(detail.body.apiKeys[0].id, aliceKey.id);
  assert.equal(detail.body.apiKeys[0].keyHash, undefined);
  assert.equal(JSON.stringify(detail.body).includes(secret), false, 'the secret is never readable again');
  assert.equal(detail.body.project.activeApiKeys, 1);

  // An empty body falls back to the default key name.
  const defaultKey = await call(`/api/projects/${aliceProject.id}/keys`, { who: 'alice', method: 'POST' });
  assert.equal(defaultKey.status, 201);
  assert.equal(defaultKey.body.apiKey.name, 'Default key');
  assert.match(defaultKey.body.secret, /^ao_live_[0-9a-f]{48}$/);
});

test('ownership: another signed-in user gets 404 on every project-scoped route', async () => {
  const me = await call('/api/me', { who: 'bob' });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.subject, 'sub_bob');

  const projectId = aliceProject.id;
  const attempts = [
    ['GET', `/api/projects/${projectId}`, undefined],
    ['PATCH', `/api/projects/${projectId}`, { name: 'Hijacked' }],
    ['DELETE', `/api/projects/${projectId}`, undefined],
    ['GET', `/api/projects/${projectId}/keys`, undefined],
    ['POST', `/api/projects/${projectId}/keys`, { name: 'Stolen' }],
    ['DELETE', `/api/projects/${projectId}/keys/${aliceKey.id}`, undefined],
  ];
  for (const [method, path, body] of attempts) {
    const result = await call(path, { who: 'bob', method, body });
    assert.equal(result.status, 404, `${method} ${path} must be 404 for a non-owner`);
    assert.deepEqual(result.body, { error: 'not_found' });
  }

  // Nothing was changed by the rejected attempts.
  const detail = await call(`/api/projects/${projectId}`, { who: 'alice' });
  assert.equal(detail.body.project.name, 'Acme Platform');
  assert.equal(detail.body.apiKeys.length, 2);
  assert.equal(detail.body.apiKeys.every((key) => key.revokedAt === null), true);

  // Bob's list is empty, and slugs are unique per owner, not globally.
  const bobList = await call('/api/projects', { who: 'bob' });
  assert.deepEqual(bobList.body.projects, []);
  const bobProject = await call('/api/projects', { who: 'bob', method: 'POST', body: { name: 'Acme Platform' } });
  assert.equal(bobProject.status, 201);
  assert.equal(bobProject.body.project.slug, 'acme-platform');
  assert.equal(bobProject.body.project.ownerId !== aliceProject.ownerId, true);
});

test('directory and overview statistics include both users and are protected', async () => {
  const anonymous = await call('/api/users');
  assert.equal(anonymous.status, 401);

  const users = await call('/api/users', { who: 'bob' });
  assert.equal(users.status, 200);
  assert.equal(users.body.users.length, 2);
  assert.deepEqual(users.body.users.map((user) => user.subject).sort(), ['sub_alice', 'sub_bob']);
  assert.equal(users.body.users.some((user) => 'key_hash' in user), false);

  const overview = await call('/api/overview', { who: 'alice' });
  assert.equal(overview.status, 200);
  assert.equal(overview.body.stats.users, 2);
  assert.equal(overview.body.stats.projects, 3);
  assert.equal(overview.body.stats.activeApiKeys, 2);
  assert.equal(overview.body.recentUsers.length, 2);
});

test('revoking a key is immediate, idempotent-safe (404) and keeps the key row', async () => {
  const revoked = await call(`/api/projects/${aliceProject.id}/keys/${aliceKey.id}`, {
    who: 'alice',
    method: 'DELETE',
  });
  assert.equal(revoked.status, 200);
  assert.deepEqual(revoked.body, { revoked: true });

  const again = await call(`/api/projects/${aliceProject.id}/keys/${aliceKey.id}`, {
    who: 'alice',
    method: 'DELETE',
  });
  assert.equal(again.status, 404);

  const detail = await call(`/api/projects/${aliceProject.id}`, { who: 'alice' });
  assert.equal(detail.body.project.activeApiKeys, 1);
  const key = detail.body.apiKeys.find((item) => item.id === aliceKey.id);
  assert.notEqual(key.revokedAt, null);
  assert.equal(detail.body.apiKeys.some((item) => item.id === aliceKey.id), true, 'revoked keys stay listed');

  const overview = await call('/api/overview', { who: 'alice' });
  assert.equal(overview.body.stats.activeApiKeys, 1);
});

test('deleting a project removes its API keys and returns 404 afterwards', async () => {
  const removed = await call(`/api/projects/${aliceProject.id}`, { who: 'alice', method: 'DELETE' });
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body, { deleted: true });

  assert.equal(db.dump().apiKeys.some((key) => key.project_id === aliceProject.id), false);
  assert.equal(db.dump().projects.some((project) => project.id === aliceProject.id), false);

  const detail = await call(`/api/projects/${aliceProject.id}`, { who: 'alice' });
  assert.equal(detail.status, 404);

  const removedAgain = await call(`/api/projects/${aliceProject.id}`, { who: 'alice', method: 'DELETE' });
  assert.equal(removedAgain.status, 404);

  // Alice's other project is untouched.
  const remaining = await call('/api/projects', { who: 'alice' });
  assert.deepEqual(remaining.body.projects.map((project) => project.id), [aliceSecondProject.id]);
});
