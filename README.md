# AnyOAuth Vite + shadcn/ui template

Repository: <https://github.com/AnyOAuth/anyoauth-vite-shadcn-template>
Hosted demo: <https://vite-shadcn.anyoauth.com>

A full-stack starter with a **Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui** frontend and a
**Hono** backend running in the same **Cloudflare Worker**. Login is handled by **AnyOAuth** managed auth,
data lives in **Cloudflare D1**, and the dashboard ships working **users, projects and API keys**.

Use it as the starting point for any app that needs accounts: users sign in with Google or GitHub through
AnyOAuth, their profile is stored in D1 keyed by `profile.subject`, and the dashboard lets them create
projects and issue API keys.

## What is included

- **AnyOAuth login** — the `@anyoauth/node/auth` managed handler is mounted at `/api/auth/*` (login,
  callback, profile, logout). Sessions are encrypted HttpOnly cookies; there is no session table to run.
- **Users** — every successful login upserts a row in `users` (subject, provider, name, email, avatar,
  login count, last seen). Accounts are matched by subject, never by email.
- **Projects** — the dashboard lists, creates, edits and deletes projects owned by the signed-in user, with
  unique slugs per account and ownership checks on every API route.
- **API keys** — each project can create and revoke keys. Only a SHA-256 hash and a short prefix are stored;
  the raw `ao_live_…` key is shown exactly once.
- **Polished dashboard** — sidebar + top bar, light/dark theme toggle, overview stats, users table, projects
  table with dialogs, project detail with API keys and settings, account settings and sign out.
- **Worker + D1** — one Worker serves the built SPA from static assets and runs the Hono API first for
  `/api/*`. D1 is bound as `DB`; migrations live in `migrations/`.
- **Tests without credentials** — `node:test` suites cover validation, key material, the managed auth
  handler, unauthenticated API responses and an authenticated ownership/API-key flow against an
  in-memory D1 stand-in.

## Quick start

Requirements: Node.js 22 or newer and a free [AnyOAuth](https://app.anyoauth.com) account.

1. **Create an AnyOAuth project** at <https://app.anyoauth.com> and register the callback URL:

   ```text
   http://localhost:5173/api/auth/callback
   ```

2. **Configure local variables.** Copy `.env.example` (or `.dev.vars.example`, same contents) to `.dev.vars`.
   `wrangler dev` reads `.dev.vars`; Vite itself needs no environment variables.

   ```sh
   cp .env.example .dev.vars
   ```

   ```dotenv
   APP_ORIGIN=http://localhost:5173
   ANYOAUTH_CLIENT_ID=prj_...
   ANYOAUTH_CLIENT_SECRET=...
   ```

3. **Install, initialize the local D1 database and start both dev servers:**

   ```sh
   npm install
   npm run db:init
   npm run dev
   ```

4. **Open <http://localhost:5173>**, continue with Google or GitHub, and create a project + API key.

`npm run dev` runs two processes side by side:

- **`dev:api`** — `wrangler dev --port 8787`: the Worker (Hono API + `/api/auth/*` + local D1 from `.dev.vars`).
- **`dev:web`** — Vite on port 5173: the React app, which proxies `/api` to `http://localhost:8787`.

The proxy keeps the browser's `Host` header (`changeOrigin: false`), so the Worker sees requests at
`http://localhost:5173` — the same origin as `APP_ORIGIN` — and the session cookie is set for the Vite
origin. Stopping `npm run dev` stops both process groups (Vite, Wrangler and workerd).

> `npm run dev:api` writes a placeholder `dist/index.html` if `dist/` does not exist yet, because
> `wrangler.jsonc` points static assets at `./dist`. Run `npm run build` for the real production assets.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Worker API on `:8787` and Vite on `:5173` together |
| `npm run dev:web` | Start only Vite (`http://localhost:5173`) |
| `npm run dev:api` | Start only `wrangler dev` (`http://localhost:8787`) |
| `npm run build` | `tsc --noEmit` then `vite build` into `dist/` |
| `npm run typecheck` | `tsc --noEmit` (frontend, `server/index.ts` and type declarations) |
| `npm test` | `node --test test/*.test.mjs` — no credentials or network needed |
| `npm run db:init` | Apply `migrations/0001_init.sql` to the local D1 database |
| `npm run preview` | Build and run the production Worker + assets locally on `:8787` |
| `npm run deploy` | Build and deploy the Worker with `wrangler deploy` |

## Architecture

```text
Development                               Production (Cloudflare Workers)
───────────                               ───────────────────────────────
Browser ──► Vite :5173                    Browser ──► Worker
  │  /api/* proxied to :8787                │  /api/*  ──► Worker first (Hono)
  ▼                                         │             ├─ /api/auth/*  -> AnyOAuth handler
Worker :8787 (wrangler dev)               │             └─ /api/*       -> JSON API (D1)
  ├─ /api/auth/*  -> AnyOAuth handler     └─ everything else ──► static assets (SPA fallback)
  └─ /api/*       -> JSON API (D1)
```

- **Static assets**: `assets.directory: ./dist`, `not_found_handling: single-page-application` (deep links
  such as `/dashboard/projects/:id` serve `index.html`), `run_worker_first: ["/api/*"]` (only API routes
  invoke the Worker first).
- **Auth handler** (`server/lib/auth.mjs`): `createAuth({ clientId, clientSecret, origin, authPath: '/api/auth',
  returnTo: '/dashboard', onLogin })`. `onLogin` upserts the D1 user keyed by `profile.subject`. The handler
  serves `GET /api/auth/login/{google|github}`, `GET /api/auth/callback`, `GET /api/auth/profile` and
  `POST /api/auth/logout`.
- **Sessions**: encrypted, authenticated HttpOnly cookie (`SameSite=Lax`, `Secure` on HTTPS), derived from
  the client secret and bound to project, origin and auth path. `GET /api/auth/profile` returns `401` when
  signed out.
- **Frontend auth state** (`src/components/auth-provider.tsx`): loads `GET /api/me` on start. Any `401`
  from any API call triggers `setUnauthorizedHandler` (`src/lib/api.ts`) and the app shows the sign-in
  screen instead of the dashboard. `startLogin(provider, '/api/auth')` and `logout('/api/auth')` come from
  `@anyoauth/client`.

### Project structure

```text
.
├── index.html                      # Vite entry + pre-paint theme script
├── components.json                 # shadcn/ui config (new-york, neutral, CSS variables, @/ aliases)
├── vite.config.ts                  # React + Tailwind v4 plugins, @ alias, :5173 with /api -> :8787 proxy
├── wrangler.jsonc                  # Worker, ASSETS, D1 binding DB, APP_ORIGIN
├── tsconfig.json                   # Strict TS for src/, server/index.ts, *.d.mts, vite.config.ts
├── migrations/
│   └── 0001_init.sql               # users, projects, api_keys schema
├── scripts/
│   ├── dev.mjs                     # runs dev:api + dev:web and cleans up both process groups
│   └── ensure-dist.mjs             # placeholder dist/index.html for `wrangler dev`
├── server/
│   ├── index.ts                    # Worker entry: env check, ASSETS fallback, app.fetch
│   ├── app.mjs                     # Hono app: /api/auth/* mount + protected JSON API
│   ├── app.d.mts                   # types for app.mjs
│   └── lib/
│       ├── auth.mjs                # createServerAuth(env, url) -> createAuth(...)
│       ├── db.mjs                  # D1 queries for users, projects and api_keys
│       ├── keys.mjs                # ao_live_<48 hex> secret, prefix, SHA-256 hash
│       ├── validation.mjs          # slugify + bounded name/description/key-name normalisation
│       ├── d1.d.mts                # minimal D1 binding types
│       └── *.d.mts                 # declarations for the .mjs modules
├── src/
│   ├── main.tsx                    # React root, Inter font, global CSS
│   ├── App.tsx                     # routes + auth gate (loading / authenticated / anonymous)
│   ├── index.css                   # Tailwind v4 + shadcn tokens (light :root, .dark) + bg-grid utility
│   ├── components/
│   │   ├── ui/                     # shadcn primitives: button, card, input, label, textarea, table,
│   │   │                           #   badge, avatar, separator, dialog, dropdown-menu, skeleton
│   │   ├── app-shell.tsx           # sidebar, mobile drawer, top bar, theme toggle, account menu
│   │   ├── auth-provider.tsx       # session state + global 401 handling + signOut
│   │   ├── login-screen.tsx        # Continue with Google / GitHub landing
│   │   ├── project-dialog.tsx      # create / edit project dialog
│   │   ├── api-keys-panel.tsx      # create key, show raw secret once, revoke
│   │   ├── project-settings.tsx    # rename/describe project, danger zone delete
│   │   ├── confirm-dialog.tsx      # destructive confirmation dialog
│   │   ├── theme-provider.tsx      # light / dark / system, localStorage "anyoauth-theme"
│   │   ├── theme-toggle.tsx        # dropdown in the top bar
│   │   ├── brand.tsx, full-page-loader.tsx, page-header.tsx, empty-state.tsx,
│   │   ├── loading-states.tsx, user-avatar.tsx
│   ├── lib/
│   │   ├── api.ts                  # fetch wrapper: JSON, same-origin cookies, 401 handler
│   │   ├── format.ts               # dates, initials, display name, auth error copy
│   │   ├── types.ts                # Profile, UserRecord, ProjectRecord, ApiKeyRecord, OverviewStats
│   │   └── utils.ts                # cn() = clsx + tailwind-merge
│   └── pages/
│       ├── overview-page.tsx       # stats cards, recent users, your projects
│       ├── users-page.tsx          # users table
│       ├── projects-page.tsx       # projects table, create/edit/delete
│       ├── project-detail-page.tsx # overview, API keys, settings, danger zone
│       ├── settings-page.tsx       # profile, session details, sign out
│       └── not-found-page.tsx      # 404
└── test/
    ├── validation.test.mjs         # slugify, normalisers, key material + hashing
    ├── auth.test.mjs               # managed handler behaviour (401/403/400/404/405, origin check)
    ├── app.test.mjs                # Hono API unauthenticated 401s, auth mount, cross-origin 403, 404
    ├── api.test.mjs                # authenticated flow: users, projects, keys, ownership, cascade delete
    └── helpers/fake-d1.mjs         # in-memory D1 stand-in used by api.test.mjs
```

### API routes

All routes return JSON and send `Cache-Control: no-store`. Errors look like `{ "error": "...", "message"?: "..." }`
with codes `unauthorized`, `invalid_json`, `validation_error`, `not_found`, `invalid_origin`, `server_error`.

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| `*` | `/api/auth/*` | — | Managed AnyOAuth handler (`login/{provider}`, `callback`, `profile`, `logout`) |
| `GET` | `/api/me` | required | `{ profile, user }` — AnyOAuth profile + D1 user row (created if missing) |
| `GET` | `/api/overview` | required | `{ stats: { users, projects, activeApiKeys }, recentUsers }` (latest 5) |
| `GET` | `/api/users?limit=1..200` | required | `{ users }` (default 200, newest activity first) |
| `GET` | `/api/projects` | required | `{ projects }` owned by the signed-in user |
| `POST` | `/api/projects` | required | `201 { project }` — body `{ name, description? }` |
| `GET` | `/api/projects/:id` | owner | `{ project, apiKeys }` |
| `PATCH` | `/api/projects/:id` | owner | `{ project }` — body `{ name, description? }`; slug stays stable |
| `DELETE` | `/api/projects/:id` | owner | `{ deleted: true }` — deletes the project and its keys |
| `GET` | `/api/projects/:id/keys` | owner | `{ apiKeys }` (includes revoked keys) |
| `POST` | `/api/projects/:id/keys` | owner | `201 { apiKey, secret }` — body `{ name? }`; `secret` is returned only here |
| `DELETE` | `/api/projects/:id/keys/:keyId` | owner | `{ revoked: true }` — sets `revoked_at` |

“owner” means the project’s `owner_id` matches the D1 user resolved from the AnyOAuth session. Non-owners
receive `404 not_found` on every project-scoped route, before any validation runs.

### Data model

`migrations/0001_init.sql` (same schema as the Next.js template):

- **`users`** — `id`, `subject` (unique), `provider`, `provider_subject`, `name`, `username`, `email`,
  `email_verified`, `avatar_url`, `created_at`, `last_seen_at`, `login_count`.
- **`projects`** — `id`, `owner_id` → `users.id`, `name`, `slug`, `description`, `created_at`, `updated_at`,
  unique `(owner_id, slug)`.
- **`api_keys`** — `id`, `project_id` → `projects.id`, `name`, `prefix`, `key_hash`, `created_at`,
  `last_used_at`, `revoked_at`.

`server/lib/db.mjs` also re-runs the schema with `CREATE TABLE IF NOT EXISTS` on first use per D1 binding, so
local development works even before `npm run db:init`; production should still apply the migration.

## Deploy to Cloudflare Workers

1. **Create the D1 database** and copy the printed `database_id` into `wrangler.jsonc`
   (`d1_databases[0].database_id`):

   ```sh
   npx wrangler d1 create anyoauth-vite-shadcn-template
   ```

2. **Apply the schema remotely:**

   ```sh
   npx wrangler d1 execute DB --remote --file=./migrations/0001_init.sql
   ```

3. **Set the production origin** in `wrangler.jsonc` (`vars.APP_ORIGIN`), for example
   `https://anyoauth-vite-shadcn-template.<your-subdomain>.workers.dev` or your custom domain. It must be
   the exact browser origin, with no trailing slash and no path.

4. **Register the callback** in your AnyOAuth project:

   ```text
   ${APP_ORIGIN}/api/auth/callback
   ```

5. **Store the credentials as Worker secrets** (never in `wrangler.jsonc` or Vite variables):

   ```sh
   npx wrangler secret put ANYOAUTH_CLIENT_ID
   npx wrangler secret put ANYOAUTH_CLIENT_SECRET
   ```

6. **Deploy:**

   ```sh
   npm run deploy
   ```

The hosted demo runs the same Worker on `https://vite-shadcn.anyoauth.com` (Worker
`anyoauth-vite-shadcn-demo`, D1 `anyoauth-vite-shadcn-demo`, AnyOAuth project `prj_vite_shadcn_demo`,
callback `https://vite-shadcn.anyoauth.com/api/auth/callback`). Its deployment config is
`wrangler.demo.jsonc`: `npm run build && npx wrangler deploy --config wrangler.demo.jsonc`.

`npm run preview` builds and serves the production bundle locally on `http://localhost:8787` with
`APP_ORIGIN=http://localhost:8787`; to test login there, add `http://localhost:8787/api/auth/callback` to
the AnyOAuth project (or temporarily use `APP_ORIGIN=http://localhost:5173` in `.dev.vars` and keep using
the Vite proxy).

## Security notes

- **The client secret is server-only.** It is read from the Worker env (`ANYOAUTH_CLIENT_ID`,
  `ANYOAUTH_CLIENT_SECRET`) and never imported into `src/`. Anything prefixed `VITE_` is bundled into the
  browser — never put secrets there. Keep `.dev.vars` and `.env*` local (both are git-ignored; only the
  `*.example` files are tracked).
- **Identify users by `profile.subject`, not email.** `users.subject` is unique and upserts use
  `ON CONFLICT(subject)`. If an email already belongs to another identity, add an explicit account-linking
  flow instead of merging profiles.
- **API keys are stored as hashes.** `createApiKey` generates `ao_live_` + 48 hex chars from 24 random bytes,
  stores `prefix` (first 16 chars, display only) and `key_hash` (SHA-256 hex), and returns the raw secret
  once from `POST /api/projects/:id/keys`. No endpoint can read it again. To verify a key later, hash the
  presented value and compare with `key_hash` where `revoked_at IS NULL`.
- **Ownership is enforced server-side on every project route.** `getProjectForOwner(ownerId, projectId)`
  scopes reads, and `UPDATE`/`DELETE` statements include `owner_id = ?`. A client-supplied owner is never
  trusted; non-owners get `404` so project ids cannot be probed.
- **401 handling.** Every protected route returns `401 { "error": "unauthorized" }` without a valid AnyOAuth
  session profile. The SPA registers a global handler so any `401` (including an expired session) shows the
  sign-in screen.
- **CSRF defence in depth.** The session cookie is `HttpOnly` + `SameSite=Lax`; mutating `/api/*` routes
  (except `/api/auth/*`, which validates its own `Origin`, e.g. logout returns `403`) reject a mismatched
  `Origin` header with `403 invalid_origin`; request bodies are JSON, which cross-site forms cannot send.
- **No caching of API responses.** Every `/api/*` response carries `Cache-Control: no-store`.
- **Input validation.** Project names are trimmed and limited to 80 characters, descriptions to 500, key
  names to 60 (blank becomes `"Default key"`), and slugs are URL-safe and capped at 48 characters.
- **Shared directory.** `GET /api/users` and `GET /api/overview` are visible to every signed-in user, the
  same as the Next.js template. Add an admin/role check there if your app needs private user data.
- **Sign out clears the cookie.** The managed session is stateless; logout clears the browser cookie (and
  `onUnauthorized` clears the UI). For immediate server-side revocation, supply a custom `session` adapter
  to `createAuth` backed by D1/KV.

## shadcn/ui in this template

- **Config** — `components.json` uses the `new-york` style, `neutral` base colour, CSS variables, the `lucide`
  icon library, and the `@/` aliases (`@/components`, `@/components/ui`, `@/lib`, `@/hooks`). There is no
  `tailwind.config.js`: Tailwind CSS v4 is configured from CSS via `@tailwindcss/vite`.
- **Tokens** — `src/index.css` imports `tailwindcss` and `tw-animate-css`, declares
  `@custom-variant dark (&:is(.dark *))`, defines the shadcn variables for light (`:root`) and dark
  (`.dark`) — including the sidebar tokens — and maps them to utilities with `@theme inline`
  (`bg-background`, `bg-card`, `text-muted-foreground`, `bg-sidebar`, `border-border`, …). Radii derive
  from `--radius`. Inter is bundled through `@fontsource-variable/inter` (no external font request).
- **`cn()`** — `src/lib/utils.ts` exports `cn(...inputs)` (clsx + tailwind-merge), used by every component.
- **Primitives** — `src/components/ui/`: `button`, `card`, `input`, `label`, `textarea`, `table`, `badge`,
  `avatar`, `separator`, `dialog`, `dropdown-menu`, `skeleton`. They use Radix primitives
  (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-avatar`,
  `@radix-ui/react-separator`, `@radix-ui/react-label`, `@radix-ui/react-slot`) and `class-variance-authority`
  for variants. Add more with `npx shadcn@latest add <component>` — it reads `components.json` and writes to
  `src/components/ui`.
- **Theming** — `ThemeProvider` (`src/components/theme-provider.tsx`) stores `light` / `dark` / `system` in
  `localStorage` under `anyoauth-theme` and toggles `.dark` on `<html>`; a small inline script in
  `index.html` applies the saved theme before first paint so there is no flash. `ThemeToggle` in the top bar
  switches it.
- **Layout** — `AppShell` (`src/components/app-shell.tsx`) is a responsive shadcn-style admin dashboard:
  a sticky sidebar with section groups, a top bar with page title, theme toggle and account dropdown, and a
  mobile drawer (`lg:` breakpoint). Feature components (`project-dialog`, `api-keys-panel`,
  `project-settings`, `confirm-dialog`, …) compose the primitives; pages in `src/pages/` only handle data
  loading and layout.

## Tests

```sh
npm test
```

Runs `node --test test/*.test.mjs` with no AnyOAuth credentials and no network access:

- `test/validation.test.mjs` — slugify, bounded normalisers, `ao_live_<48 hex>` key material, prefix and
  SHA-256 hash.
- `test/auth.test.mjs` — managed handler mounted at `/api/auth`: anonymous profile `401` + `no-store`,
  logout without/with foreign origin `403`, unsupported provider `400`, query strings on login `400`,
  `404` outside the mount, foreign-origin request `400`, wrong method `405`, missing credentials throw.
- `test/app.test.mjs` — Hono app: `401 { error: "unauthorized" }` on every protected route without a
  session, the `/api/auth/*` mount, cross-origin mutating requests `403`, JSON `404` for unknown API routes.
- `test/api.test.mjs` — the authenticated flow with an injected fake profile and an in-memory D1 stand-in
  (`test/helpers/fake-d1.mjs`): user upsert by subject, project CRUD + unique slugs + validation, keys
  (raw secret only in the create response, hash + prefix stored, never listed again), non-owner `404` on
  every project-scoped route, directory/overview stats, revoke, and cascade delete of keys.

Set `APP_ORIGIN`, `ANYOAUTH_CLIENT_ID` and `ANYOAUTH_CLIENT_SECRET` in a test file before importing the
auth module (see `test/auth.test.mjs` for the pattern); placeholders are enough because the SDK derives
cookie keys locally.

## Troubleshooting

- **`login_unavailable` or `sign_in_failed` redirect** — check `ANYOAUTH_CLIENT_ID` / `ANYOAUTH_CLIENT_SECRET`
  in `.dev.vars` and that the registered callback is exactly `http://localhost:5173/api/auth/callback`.
  Callback failures redirect to `/dashboard?auth_error=…`, which the sign-in screen displays.
- **Everything API returns `401` after login** — `APP_ORIGIN` must equal the browser origin. In dev it is
  `http://localhost:5173` (the Vite proxy keeps the Host header); if you open the app on a different host or
  port, update `APP_ORIGIN` in `.dev.vars` and register the matching callback.
- **Port 5173 or 8787 already in use** — the dev servers use fixed ports (`strictPort` on Vite). Stop the
  other process or change the port in `vite.config.ts` / `dev:api`, then update `APP_ORIGIN` and the
  callback URL to match.
- **`D1 binding DB is missing`** — bind a D1 database named `anyoauth-vite-shadcn-template` as `DB` in
  `wrangler.jsonc` and run `npm run db:init` for local development.

## Reference

- [AnyOAuth documentation](https://anyoauth.com/docs/)
- [AnyOAuth frontend integrations](https://anyoauth.com/docs/frontend-integrations/)
- Sibling templates: `integrations/templates/nextjs`, `integrations/templates/astro`
