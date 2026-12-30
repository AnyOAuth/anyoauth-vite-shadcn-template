import { createApp } from './app.mjs';

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface Env {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  DB: unknown;
  APP_ORIGIN?: string;
  ANYOAUTH_CLIENT_ID?: string;
  ANYOAUTH_CLIENT_SECRET?: string;
}

const app = createApp();

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (!env.ANYOAUTH_CLIENT_ID || !env.ANYOAUTH_CLIENT_SECRET) {
      return Response.json(
        {
          error: 'not_configured',
          message:
            'Set ANYOAUTH_CLIENT_ID and ANYOAUTH_CLIENT_SECRET. For local dev copy .env.example to .dev.vars; for production use `wrangler secret put`.',
        },
        { status: 500 },
      );
    }

    // In production Cloudflare serves static assets before invoking the Worker except for
    // /api/* (run_worker_first). Reaching the Worker for anything else only happens in local
    // previews or tests, where the bound ASSETS fetcher serves the SPA.
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/') && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return app.fetch(request, env, ctx);
  },
};
