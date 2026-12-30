import type { Profile } from '@anyoauth/client';

export type { Profile };

export interface UserRecord {
  id: string;
  subject: string;
  provider: string;
  providerSubject: string | null;
  name: string | null;
  username: string | null;
  email: string | null;
  emailVerified: boolean;
  avatarUrl: string | null;
  createdAt: string;
  lastSeenAt: string;
  loginCount: number;
}

export interface ProjectRecord {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  activeApiKeys?: number;
}

export interface ApiKeyRecord {
  id: string;
  projectId: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface OverviewStats {
  users: number;
  projects: number;
  activeApiKeys: number;
}
