import test from 'node:test';
import assert from 'node:assert/strict';
import { createServerAuth } from '../server/lib/auth.mjs';

process.env.APP_ORIGIN = 'http://localhost:5173';
process.env.ANYOAUTH_CLIENT_ID = 'prj_test';
process.env.ANYOAUTH_CLIENT_SECRET = 'test_secret_that_is_long_enough_for_derivation';

const env = {
  APP_ORIGIN: process.env.APP_ORIGIN,
  ANYOAUTH_CLIENT_ID: process.env.ANYOAUTH_CLIENT_ID,
  ANYOAUTH_CLIENT_SECRET: process.env.ANYOAUTH_CLIENT_SECRET,
};
const origin = env.APP_ORIGIN;
const auth = createServerAuth(env, new URL(origin));
const request = (path, init) => new Request(`${origin}${path}`, init);

test('mounts the managed handler under /api/auth', () => {
  assert.equal(auth.authPath, '/api/auth');
  assert.equal(auth.origin, origin);
});

test('returns 401 for an anonymous profile read', async () => {
  const response = await auth.handle(request('/api/auth/profile'));
  assert.equal(response.status, 401);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.deepEqual(await response.json(), { error: 'unauthorized' });
});

test('rejects logout without the configured origin', async () => {
  const response = await auth.handle(request('/api/auth/logout', { method: 'POST' }));
  assert.equal(response.status, 403);
  const crossOrigin = await auth.handle(
    request('/api/auth/logout', { method: 'POST', headers: { Origin: 'https://evil.example' } }),
  );
  assert.equal(crossOrigin.status, 403);
});

test('rejects unsupported login providers', async () => {
  const response = await auth.handle(request('/api/auth/login/email'));
  assert.equal(response.status, 400);
  // Query strings on login routes are refused before any redirect is built.
  const withQuery = await auth.handle(request('/api/auth/login/google?next=https://evil.example'));
  assert.equal(withQuery.status, 400);
});

test('returns 404 outside the auth mount', async () => {
  const response = await auth.handle(request('/not-auth'));
  assert.equal(response.status, 404);
});

test('rejects requests for a different origin', async () => {
  const response = await auth.handle(new Request('https://evil.example/api/auth/profile'));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'invalid_origin' });
});

test('returns 405 for the wrong method on a known route', async () => {
  const response = await auth.handle(request('/api/auth/logout'));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
});

test('refuses to build a handler without client credentials', () => {
  assert.throws(() => createServerAuth({ APP_ORIGIN: origin }, new URL(origin)), /ANYOAUTH_CLIENT_ID/);
});
