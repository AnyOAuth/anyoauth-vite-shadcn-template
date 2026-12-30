export interface ApiKeyMaterial {
  secret: string;
  prefix: string;
  hash: string;
}

export function hashApiKey(value: unknown): Promise<string>;
export function createApiKeyMaterial(): Promise<ApiKeyMaterial>;
