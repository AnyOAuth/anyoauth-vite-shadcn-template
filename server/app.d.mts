import type { Profile } from '@anyoauth/node';

export interface AppEnv {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  DB: unknown;
  APP_ORIGIN?: string;
  ANYOAUTH_CLIENT_ID?: string;
  ANYOAUTH_CLIENT_SECRET?: string;
}

export interface AppExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface AppAuth {
  handle(request: Request): Promise<Response>;
  getProfile(request: Request): Promise<Profile | null>;
}

export interface App {
  fetch(request: Request, env: AppEnv, ctx?: AppExecutionContext): Response | Promise<Response>;
}

export interface CreateAppOptions {
  /** Optional auth factory override for tests. Defaults to createServerAuth(env, url). */
  auth?: (env: AppEnv, url: URL) => AppAuth;
}

export function createApp(options?: CreateAppOptions): App;
