import { Hono } from 'hono';
import { createServerAuth } from './lib/auth.mjs';
import {
  createApiKey,
  createProject,
  deleteProject,
  ensureUserId,
  getOverviewStats,
  getProjectForOwner,
  getUserById,
  listApiKeys,
  listProjectsByOwner,
  listUsers,
  revokeApiKey,
  updateProject,
} from './lib/db.mjs';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Build the Hono app. Lives in its own module (separate from the Worker entry) so tests can
 * mount it directly without credentials or network. `options.auth` lets tests substitute the
 * AnyOAuth handler; production uses `createServerAuth`.
 */
export function createApp(options = {}) {
  const authFor = options.auth ?? createServerAuth;
  const app = new Hono();

  app.onError((error, c) => {
    console.error('Unhandled API error:', error);
    return c.json({ error: 'server_error' }, 500);
  });

  // API responses are per-user and must never be cached by browsers or intermediaries.
  app.use('/api/*', async (c, next) => {
    await next();
    if (c.res && !c.res.headers.has('Cache-Control')) {
      c.header('Cache-Control', 'no-store');
    }
  });

  // Defence in depth for the app's own mutating routes (on top of SameSite=Lax cookies):
  // a browser that sends an Origin header must be on this app's origin. /api/auth/* is
  // excluded because the AnyOAuth SDK validates Origin itself (e.g. logout -> 403).
  app.use('/api/*', async (c, next) => {
    if (c.req.path.startsWith('/api/auth')) return next();
    if (MUTATING_METHODS.has(c.req.method)) {
      const origin = c.req.header('origin');
      const expected = c.env?.APP_ORIGIN || new URL(c.req.url).origin;
      if (origin && origin !== expected) {
        return c.json({ error: 'invalid_origin' }, 403);
      }
    }
    return next();
  });

  // AnyOAuth managed handler: /api/auth/login/{provider}, /callback, /profile, /logout.
  app.all('/api/auth/*', (c) => authFor(c.env, new URL(c.req.url)).handle(c.req.raw));

  /** Resolve the AnyOAuth session and the matching D1 user, or a 401 response. */
  async function authenticate(c) {
    const auth = authFor(c.env, new URL(c.req.url));
    const profile = await auth.getProfile(c.req.raw);
    if (!profile) {
      return { error: c.json({ error: 'unauthorized' }, 401) };
    }
    const userId = await ensureUserId(c.env.DB, profile);
    return { profile, userId };
  }

  async function readJson(c) {
    try {
      return { body: await c.req.json() };
    } catch {
      return { error: c.json({ error: 'invalid_json' }, 400) };
    }
  }

  function validationError(c, error, fallback) {
    return c.json(
      { error: 'validation_error', message: error instanceof Error ? error.message : fallback },
      400,
    );
  }

  // ---------- Session and directory ----------

  app.get('/api/me', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const user = await getUserById(c.env.DB, auth.userId);
    return c.json({ profile: auth.profile, user });
  });

  app.get('/api/overview', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const [stats, recentUsers] = await Promise.all([
      getOverviewStats(c.env.DB),
      listUsers(c.env.DB, 5),
    ]);
    return c.json({ stats, recentUsers });
  });

  app.get('/api/users', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const requested = Number.parseInt(c.req.query('limit') ?? '', 10);
    const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 200) : 200;
    return c.json({ users: await listUsers(c.env.DB, limit) });
  });

  // ---------- Projects (always scoped to the signed-in owner) ----------

  app.get('/api/projects', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    return c.json({ projects: await listProjectsByOwner(c.env.DB, auth.userId) });
  });

  app.post('/api/projects', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const parsed = await readJson(c);
    if (parsed.error) return parsed.error;
    try {
      const project = await createProject(c.env.DB, auth.userId, parsed.body ?? {});
      return c.json({ project }, 201);
    } catch (error) {
      return validationError(c, error, 'Invalid project.');
    }
  });

  app.get('/api/projects/:id', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const project = await getProjectForOwner(c.env.DB, auth.userId, c.req.param('id'));
    if (!project) return c.json({ error: 'not_found' }, 404);
    return c.json({ project, apiKeys: await listApiKeys(c.env.DB, project.id) });
  });

  app.patch('/api/projects/:id', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    // Ownership is checked before validation so non-owners always get 404, never a hint.
    const project = await getProjectForOwner(c.env.DB, auth.userId, c.req.param('id'));
    if (!project) return c.json({ error: 'not_found' }, 404);
    const parsed = await readJson(c);
    if (parsed.error) return parsed.error;
    try {
      const updated = await updateProject(c.env.DB, auth.userId, project.id, parsed.body ?? {});
      if (!updated) return c.json({ error: 'not_found' }, 404);
      return c.json({ project: updated });
    } catch (error) {
      return validationError(c, error, 'Invalid project.');
    }
  });

  app.delete('/api/projects/:id', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const removed = await deleteProject(c.env.DB, auth.userId, c.req.param('id'));
    if (!removed) return c.json({ error: 'not_found' }, 404);
    return c.json({ deleted: true });
  });

  // ---------- Project API keys ----------

  app.get('/api/projects/:id/keys', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const project = await getProjectForOwner(c.env.DB, auth.userId, c.req.param('id'));
    if (!project) return c.json({ error: 'not_found' }, 404);
    return c.json({ apiKeys: await listApiKeys(c.env.DB, project.id) });
  });

  app.post('/api/projects/:id/keys', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const project = await getProjectForOwner(c.env.DB, auth.userId, c.req.param('id'));
    if (!project) return c.json({ error: 'not_found' }, 404);

    // The key name is optional; an empty or non-JSON body falls back to the default name.
    let body = {};
    try {
      body = (await c.req.json()) ?? {};
    } catch {
      body = {};
    }

    try {
      const result = await createApiKey(c.env.DB, project.id, body?.name);
      return c.json(result, 201);
    } catch (error) {
      return validationError(c, error, 'Invalid key.');
    }
  });

  app.delete('/api/projects/:id/keys/:keyId', async (c) => {
    const auth = await authenticate(c);
    if (auth.error) return auth.error;
    const project = await getProjectForOwner(c.env.DB, auth.userId, c.req.param('id'));
    if (!project) return c.json({ error: 'not_found' }, 404);
    const revoked = await revokeApiKey(c.env.DB, project.id, c.req.param('keyId'));
    if (!revoked) return c.json({ error: 'not_found' }, 404);
    return c.json({ revoked: true });
  });

  app.notFound((c) => c.json({ error: 'not_found' }, 404));

  return app;
}
