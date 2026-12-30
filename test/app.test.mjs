import test from 'node:test';
import assert from 'node:assert/strict';

process.env.APP_ORIGIN = 'http://localhost:5173';
process.env.ANYOAUTH_CLIENT_ID = 'prj_test';
process.env.ANYOAUTH_CLIENT_SECRET = 'test_secret_that_is_long_enough_for_derivation';

const { createApp } = await import('../server/app.mjs');

const origin = 'http://localhost:5173';
const env = {
  APP_ORIGIN: origin,
  ANYOAUTH_CLIENT_ID: 'prj_test',
  ANYOAUTH_CLIENT_SECRET: 'test_secret_that_is_long_enough_for_derivation',
};
const app = createApp();
const request = (path, init) => new Request(`${origin}${path}`, init);

async function call(path, init) {
  const response = await app.fetch(request(path, init), env);
  const text = await response.text();
  return {
    response,
    body: text ? JSON.parse(text) : null,
  };
}

const protectedRoutes = [
  ['GET', '/api/me'],
  ['GET', '/api/overview'],
  ['GET', '/api/users'],
  ['GET', '/api/projects'],
  ['POST', '/api/projects'],
  ['GET', '/api/projects/prj_123'],
  ['PATCH', '/api/projects/prj_123'],
  ['DELETE', '/api/projects/prj_123'],
  ['GET', '/api/projects/prj_123/keys'],
  ['POST', '/api/projects/prj_123/keys'],
  ['DELETE', '/api/projects/prj_123/keys/key_123'],
];

for (const [method, path] of protectedRoutes) {
  test(`returns 401 for ${method} ${path} without a session`, async () => {
    const { response, body } = await call(path, {
      method,
      headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json', Origin: origin },
      body: method === 'POST' || method === 'PATCH' ? JSON.stringify({ name: 'Test' }) : undefined,
    });
    assert.equal(response.status, 401);
    assert.deepEqual(body, { error: 'unauthorized' });
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  });
}

test('mounts the AnyOAuth handler at /api/auth/*', async () => {
  const profile = await call('/api/auth/profile');
  assert.equal(profile.response.status, 401);
  assert.match(profile.response.headers.get('cache-control') ?? '', /no-store/);

  const logout = await call('/api/auth/logout', { method: 'POST' });
  assert.equal(logout.response.status, 403);

  const provider = await call('/api/auth/login/email');
  assert.equal(provider.response.status, 400);

  const method = await call('/api/auth/logout');
  assert.equal(method.response.status, 405);
});

test('rejects cross-origin mutating API requests with 403', async () => {
  const { response, body } = await call('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: JSON.stringify({ name: 'Injected' }),
  });
  assert.equal(response.status, 403);
  assert.deepEqual(body, { error: 'invalid_origin' });

  const key = await call('/api/projects/prj_123/keys', {
    method: 'POST',
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(key.response.status, 403);
});

test('returns JSON 404 for unknown API routes', async () => {
  const { response, body } = await call('/api/does-not-exist');
  assert.equal(response.status, 404);
  assert.deepEqual(body, { error: 'not_found' });
});
