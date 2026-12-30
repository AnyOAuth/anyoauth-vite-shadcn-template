import { createApiKeyMaterial } from './keys.mjs';
import { normalizeDescription, normalizeKeyName, normalizeProjectName, slugify } from './validation.mjs';

/**
 * Same schema as migrations/0001_init.sql. `ensureSchema` re-runs it with IF NOT EXISTS on
 * the first query per D1 binding so a fresh local database works even before `npm run db:init`.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    provider_subject TEXT,
    name TEXT,
    username TEXT,
    email TEXT,
    email_verified INTEGER NOT NULL DEFAULT 0,
    avatar_url TEXT,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    login_count INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (owner_id, slug)
  )`,
  `CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_used_at TEXT,
    revoked_at TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  )`,
  'CREATE INDEX IF NOT EXISTS projects_owner_idx ON projects(owner_id)',
  'CREATE INDEX IF NOT EXISTS api_keys_project_idx ON api_keys(project_id)',
];

const schemaReady = new WeakSet();

async function ensureSchema(db) {
  if (!db) {
    throw new Error(
      'D1 binding DB is missing. Run `npm run db:init` for local development and bind a D1 database in wrangler.jsonc for deployment.',
    );
  }
  if (schemaReady.has(db)) return;
  await db.batch(SCHEMA.map((statement) => db.prepare(statement)));
  schemaReady.add(db);
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    subject: row.subject,
    provider: row.provider,
    providerSubject: row.provider_subject ?? null,
    name: row.name ?? null,
    username: row.username ?? null,
    email: row.email ?? null,
    emailVerified: Boolean(row.email_verified),
    avatarUrl: row.avatar_url ?? null,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    loginCount: Number(row.login_count ?? 1),
  };
}

function mapProject(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    activeApiKeys: row.active_api_keys === undefined ? undefined : Number(row.active_api_keys),
  };
}

function mapApiKey(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    prefix: row.prefix,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at ?? null,
    revokedAt: row.revoked_at ?? null,
  };
}

/** Upsert by `profile.subject` - never by email. Returns the D1 user id. */
export async function upsertUser(db, profile) {
  await ensureSchema(db);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const row = await db
    .prepare(
      `INSERT INTO users
        (id, subject, provider, provider_subject, name, username, email, email_verified, avatar_url, created_at, last_seen_at, login_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(subject) DO UPDATE SET
         provider = excluded.provider,
         provider_subject = excluded.provider_subject,
         name = excluded.name,
         username = excluded.username,
         email = excluded.email,
         email_verified = excluded.email_verified,
         avatar_url = excluded.avatar_url,
         last_seen_at = excluded.last_seen_at,
         login_count = users.login_count + 1
       RETURNING id`,
    )
    .bind(
      id,
      profile.subject,
      profile.provider,
      profile.providerSubject ?? null,
      profile.name ?? null,
      profile.username ?? null,
      profile.email ?? null,
      profile.emailVerified ? 1 : 0,
      profile.avatarUrl ?? null,
      now,
      now,
    )
    .first();
  return row?.id ?? id;
}

/** Resolve the D1 id for a signed-in AnyOAuth profile, creating the row if needed. */
export async function ensureUserId(db, profile) {
  await ensureSchema(db);
  const existing = await db.prepare('SELECT id FROM users WHERE subject = ?').bind(profile.subject).first();
  if (existing?.id) return existing.id;
  return upsertUser(db, profile);
}

export async function getUserById(db, id) {
  await ensureSchema(db);
  const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  return mapUser(row);
}

export async function listUsers(db, limit = 200) {
  await ensureSchema(db);
  const { results } = await db
    .prepare('SELECT * FROM users ORDER BY last_seen_at DESC, created_at DESC LIMIT ?')
    .bind(limit)
    .all();
  return (results ?? []).map(mapUser);
}

export async function getOverviewStats(db) {
  await ensureSchema(db);
  const [users, projects, keys] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS count FROM users').first(),
    db.prepare('SELECT COUNT(*) AS count FROM projects').first(),
    db.prepare('SELECT COUNT(*) AS count FROM api_keys WHERE revoked_at IS NULL').first(),
  ]);
  return {
    users: Number(users?.count ?? 0),
    projects: Number(projects?.count ?? 0),
    activeApiKeys: Number(keys?.count ?? 0),
  };
}

export async function listProjectsByOwner(db, ownerId) {
  await ensureSchema(db);
  const { results } = await db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM api_keys k WHERE k.project_id = p.id AND k.revoked_at IS NULL) AS active_api_keys
       FROM projects p
       WHERE p.owner_id = ?
       ORDER BY p.updated_at DESC, p.created_at DESC`,
    )
    .bind(ownerId)
    .all();
  return (results ?? []).map(mapProject);
}

/** Every project-scoped route goes through this so ownership is enforced in the query itself. */
export async function getProjectForOwner(db, ownerId, projectId) {
  await ensureSchema(db);
  const row = await db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM api_keys k WHERE k.project_id = p.id AND k.revoked_at IS NULL) AS active_api_keys
       FROM projects p
       WHERE p.id = ? AND p.owner_id = ?`,
    )
    .bind(projectId, ownerId)
    .first();
  return mapProject(row);
}

async function uniqueSlug(db, ownerId, base) {
  let slug = base;
  for (let attempt = 2; attempt < 100; attempt += 1) {
    const existing = await db.prepare('SELECT id FROM projects WHERE owner_id = ? AND slug = ?').bind(ownerId, slug).first();
    if (!existing) return slug;
    slug = `${base}-${attempt}`;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

export async function createProject(db, ownerId, input) {
  const name = normalizeProjectName(input?.name);
  const description = normalizeDescription(input?.description);
  await ensureSchema(db);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const slug = await uniqueSlug(db, ownerId, slugify(name));
  await db
    .prepare('INSERT INTO projects (id, owner_id, name, slug, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, ownerId, name, slug, description, now, now)
    .run();
  return { id, ownerId, name, slug, description, createdAt: now, updatedAt: now, activeApiKeys: 0 };
}

export async function updateProject(db, ownerId, projectId, input) {
  const name = normalizeProjectName(input?.name);
  const description = normalizeDescription(input?.description);
  await ensureSchema(db);
  const now = new Date().toISOString();
  const result = await db
    .prepare('UPDATE projects SET name = ?, description = ?, updated_at = ? WHERE id = ? AND owner_id = ?')
    .bind(name, description, now, projectId, ownerId)
    .run();
  if (!result.meta?.changes) return null;
  return getProjectForOwner(db, ownerId, projectId);
}

export async function deleteProject(db, ownerId, projectId) {
  await ensureSchema(db);
  const project = await db.prepare('SELECT id FROM projects WHERE id = ? AND owner_id = ?').bind(projectId, ownerId).first();
  if (!project) return false;
  await db.batch([
    db.prepare('DELETE FROM api_keys WHERE project_id = ?').bind(projectId),
    db.prepare('DELETE FROM projects WHERE id = ? AND owner_id = ?').bind(projectId, ownerId),
  ]);
  return true;
}

export async function listApiKeys(db, projectId) {
  await ensureSchema(db);
  const { results } = await db
    .prepare('SELECT * FROM api_keys WHERE project_id = ? ORDER BY created_at DESC')
    .bind(projectId)
    .all();
  return (results ?? []).map(mapApiKey);
}

/** Creates a key, stores only prefix + SHA-256 hash, and returns the raw secret exactly once. */
export async function createApiKey(db, projectId, nameInput) {
  const name = normalizeKeyName(nameInput);
  await ensureSchema(db);
  const { secret, prefix, hash } = await createApiKeyMaterial();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .prepare('INSERT INTO api_keys (id, project_id, name, prefix, key_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, projectId, name, prefix, hash, now)
    .run();
  return {
    apiKey: { id, projectId, name, prefix, createdAt: now, lastUsedAt: null, revokedAt: null },
    secret,
  };
}

export async function revokeApiKey(db, projectId, keyId) {
  await ensureSchema(db);
  const now = new Date().toISOString();
  const result = await db
    .prepare('UPDATE api_keys SET revoked_at = ? WHERE id = ? AND project_id = ? AND revoked_at IS NULL')
    .bind(now, keyId, projectId)
    .run();
  return Boolean(result.meta?.changes);
}
