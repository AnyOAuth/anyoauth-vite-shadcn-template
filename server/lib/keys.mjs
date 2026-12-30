function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function hashApiKey(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value)));
  return toHex(new Uint8Array(digest));
}

/**
 * Returns the raw secret (shown to the user once), a short display prefix, and the
 * SHA-256 hash that is the only thing persisted in D1.
 */
export async function createApiKeyMaterial() {
  const random = crypto.getRandomValues(new Uint8Array(24));
  const secret = `ao_live_${toHex(random)}`;
  const prefix = secret.slice(0, 16);
  const hash = await hashApiKey(secret);
  return { secret, prefix, hash };
}
