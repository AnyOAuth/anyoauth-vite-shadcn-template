import type { Profile } from '@anyoauth/node';
import type { ManagedAuth } from '@anyoauth/node/auth';
import type { D1Database } from './d1.mjs';

export interface RuntimeEnv {
  DB: D1Database;
  APP_ORIGIN?: string;
  ANYOAUTH_CLIENT_ID?: string;
  ANYOAUTH_CLIENT_SECRET?: string;
}

export function createServerAuth(env: RuntimeEnv, url: URL): ManagedAuth;
export function getSessionProfile(env: RuntimeEnv, url: URL, request: Request): Promise<Profile | null>;
