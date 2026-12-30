import { createAuth } from '@anyoauth/node/auth';
import { upsertUser } from './db.mjs';

/**
 * One managed AnyOAuth handler per Worker env object. `createAuth` derives its cookie keys
 * lazily, so caching per env avoids repeating the derivation on every request while keeping
 * separate envs (tests, previews) isolated.
 */
const instances = new WeakMap();

export function createServerAuth(env, url) {
  if (!env?.ANYOAUTH_CLIENT_ID || !env?.ANYOAUTH_CLIENT_SECRET) {
    throw new Error(
      'Set ANYOAUTH_CLIENT_ID and ANYOAUTH_CLIENT_SECRET in .dev.vars (local dev) or with `wrangler secret put` (production).',
    );
  }
  const origin = env.APP_ORIGIN || url.origin;
  const cacheKey = `${origin}|${env.ANYOAUTH_CLIENT_ID}|${env.ANYOAUTH_CLIENT_SECRET}`;
  const cached = instances.get(env);
  if (cached && cached.key === cacheKey) return cached.auth;

  const auth = createAuth({
    clientId: env.ANYOAUTH_CLIENT_ID,
    clientSecret: env.ANYOAUTH_CLIENT_SECRET,
    origin,
    authPath: '/api/auth',
    returnTo: '/dashboard',
    onLogin: async (profile) => {
      await upsertUser(env.DB, profile);
    },
  });
  instances.set(env, { key: cacheKey, auth });
  return auth;
}

export async function getSessionProfile(env, url, request) {
  return createServerAuth(env, url).getProfile(request);
}
