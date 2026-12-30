/**
 * Minimal in-memory stand-in for a Cloudflare D1 binding, used only by the API tests.
 * It understands the exact statements issued by server/lib/db.mjs (after whitespace
 * normalisation) and throws on anything else so drift is caught loudly. It is not a SQL engine.
 */
const normalize = (sql) => String(sql).replace(/\s+/g, ' ').trim();

export function createFakeD1() {
  const users = new Map();
  const projects = new Map();
  const apiKeys = new Map();

  function activeKeyCount(projectId) {
    let count = 0;
    for (const key of apiKeys.values()) {
      if (key.project_id === projectId && !key.revoked_at) count += 1;
    }
    return count;
  }

  function withKeyCount(project) {
    return { ...project, active_api_keys: activeKeyCount(project.id) };
  }

  function execute(rawSql, params) {
    const sql = normalize(rawSql);

    if (sql.startsWith('CREATE TABLE') || sql.startsWith('CREATE INDEX')) {
      return { rows: [], changes: 0 };
    }

    // ---------- users ----------
    if (sql.startsWith('INSERT INTO users')) {
      const [id, subject, provider, providerSubject, name, username, email, emailVerified, avatarUrl, createdAt, lastSeenAt] =
        params;
      const existing = [...users.values()].find((row) => row.subject === subject);
      if (existing) {
        Object.assign(existing, {
          provider,
          provider_subject: providerSubject,
          name,
          username,
          email,
          email_verified: emailVerified,
          avatar_url: avatarUrl,
          last_seen_at: lastSeenAt,
          login_count: existing.login_count + 1,
        });
        return { rows: [{ id: existing.id }], changes: 1 };
      }
      users.set(id, {
        id,
        subject,
        provider,
        provider_subject: providerSubject,
        name,
        username,
        email,
        email_verified: emailVerified,
        avatar_url: avatarUrl,
        created_at: createdAt,
        last_seen_at: lastSeenAt,
        login_count: 1,
      });
      return { rows: [{ id }], changes: 1 };
    }
    if (sql === 'SELECT id FROM users WHERE subject = ?') {
      const row = [...users.values()].find((user) => user.subject === params[0]);
      return { rows: row ? [{ id: row.id }] : [], changes: 0 };
    }
    if (sql === 'SELECT * FROM users WHERE id = ?') {
      const row = users.get(params[0]);
      return { rows: row ? [{ ...row }] : [], changes: 0 };
    }
    if (sql === 'SELECT * FROM users ORDER BY last_seen_at DESC, created_at DESC LIMIT ?') {
      const rows = [...users.values()]
        .sort((a, b) => (a.last_seen_at === b.last_seen_at ? 0 : a.last_seen_at < b.last_seen_at ? 1 : -1))
        .slice(0, Number(params[0]));
      return { rows: rows.map((row) => ({ ...row })), changes: 0 };
    }
    if (sql === 'SELECT COUNT(*) AS count FROM users') {
      return { rows: [{ count: users.size }], changes: 0 };
    }

    // ---------- stats ----------
    if (sql === 'SELECT COUNT(*) AS count FROM projects') {
      return { rows: [{ count: projects.size }], changes: 0 };
    }
    if (sql === 'SELECT COUNT(*) AS count FROM api_keys WHERE revoked_at IS NULL') {
      return { rows: [{ count: [...apiKeys.values()].filter((key) => !key.revoked_at).length }], changes: 0 };
    }

    // ---------- projects ----------
    if (sql.startsWith('SELECT p.*') && sql.includes('WHERE p.owner_id = ?')) {
      const rows = [...projects.values()]
        .filter((project) => project.owner_id === params[0])
        .sort((a, b) => (a.updated_at === b.updated_at ? 0 : a.updated_at < b.updated_at ? 1 : -1))
        .map(withKeyCount);
      return { rows, changes: 0 };
    }
    if (sql.startsWith('SELECT p.*') && sql.includes('WHERE p.id = ? AND p.owner_id = ?')) {
      const project = projects.get(params[0]);
      const row = project && project.owner_id === params[1] ? withKeyCount(project) : null;
      return { rows: row ? [row] : [], changes: 0 };
    }
    if (sql === 'SELECT id FROM projects WHERE owner_id = ? AND slug = ?') {
      const row = [...projects.values()].find(
        (project) => project.owner_id === params[0] && project.slug === params[1],
      );
      return { rows: row ? [{ id: row.id }] : [], changes: 0 };
    }
    if (sql.startsWith('INSERT INTO projects')) {
      const [id, ownerId, name, slug, description, createdAt, updatedAt] = params;
      projects.set(id, {
        id,
        owner_id: ownerId,
        name,
        slug,
        description,
        created_at: createdAt,
        updated_at: updatedAt,
      });
      return { rows: [], changes: 1 };
    }
    if (sql.startsWith('UPDATE projects SET name = ?, description = ?, updated_at = ? WHERE id = ? AND owner_id = ?')) {
      const [name, description, updatedAt, projectId, ownerId] = params;
      const project = projects.get(projectId);
      if (!project || project.owner_id !== ownerId) return { rows: [], changes: 0 };
      Object.assign(project, { name, description, updated_at: updatedAt });
      return { rows: [], changes: 1 };
    }
    if (sql === 'SELECT id FROM projects WHERE id = ? AND owner_id = ?') {
      const project = projects.get(params[0]);
      const match = project && project.owner_id === params[1];
      return { rows: match ? [{ id: project.id }] : [], changes: 0 };
    }
    if (sql === 'DELETE FROM projects WHERE id = ? AND owner_id = ?') {
      const project = projects.get(params[0]);
      if (!project || project.owner_id !== params[1]) return { rows: [], changes: 0 };
      projects.delete(params[0]);
      return { rows: [], changes: 1 };
    }

    // ---------- api keys ----------
    if (sql === 'DELETE FROM api_keys WHERE project_id = ?') {
      let changes = 0;
      for (const [id, key] of apiKeys) {
        if (key.project_id === params[0]) {
          apiKeys.delete(id);
          changes += 1;
        }
      }
      return { rows: [], changes };
    }
    if (sql === 'SELECT * FROM api_keys WHERE project_id = ? ORDER BY created_at DESC') {
      const rows = [...apiKeys.values()]
        .filter((key) => key.project_id === params[0])
        .sort((a, b) => (a.created_at === b.created_at ? 0 : a.created_at < b.created_at ? 1 : -1))
        .map((key) => ({ ...key }));
      return { rows, changes: 0 };
    }
    if (sql.startsWith('INSERT INTO api_keys')) {
      const [id, projectId, name, prefix, keyHash, createdAt] = params;
      apiKeys.set(id, {
        id,
        project_id: projectId,
        name,
        prefix,
        key_hash: keyHash,
        created_at: createdAt,
        last_used_at: null,
        revoked_at: null,
      });
      return { rows: [], changes: 1 };
    }
    if (sql === 'UPDATE api_keys SET revoked_at = ? WHERE id = ? AND project_id = ? AND revoked_at IS NULL') {
      const [revokedAt, keyId, projectId] = params;
      const key = apiKeys.get(keyId);
      if (!key || key.project_id !== projectId || key.revoked_at) return { rows: [], changes: 0 };
      key.revoked_at = revokedAt;
      return { rows: [], changes: 1 };
    }

    throw new Error(`FakeD1 does not support this statement: ${sql}`);
  }

  class Statement {
    constructor(sql) {
      this.sql = sql;
      this.params = [];
    }

    bind(...params) {
      this.params = params;
      return this;
    }

    async first(colName) {
      const { rows } = execute(this.sql, this.params);
      const row = rows[0] ?? null;
      if (!row) return null;
      return colName ? row[colName] : row;
    }

    async all() {
      const { rows } = execute(this.sql, this.params);
      return { results: rows, success: true };
    }

    async run() {
      const { rows, changes } = execute(this.sql, this.params);
      return { results: rows, success: true, meta: { changes } };
    }
  }

  return {
    prepare: (sql) => new Statement(sql),
    async batch(statements) {
      return statements.map((statement) => {
        const { rows, changes } = execute(statement.sql, statement.params);
        return { results: rows, success: true, meta: { changes } };
      });
    },
    /** Test-only inspection of the stored rows. */
    dump() {
      return {
        users: [...users.values()].map((row) => ({ ...row })),
        projects: [...projects.values()].map((row) => ({ ...row })),
        apiKeys: [...apiKeys.values()].map((row) => ({ ...row })),
      };
    },
  };
}
