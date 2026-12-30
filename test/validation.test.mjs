import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDescription, normalizeKeyName, normalizeProjectName, slugify } from '../server/lib/validation.mjs';
import { createApiKeyMaterial, hashApiKey } from '../server/lib/keys.mjs';

test('slugify produces stable URL-safe project slugs', () => {
  assert.equal(slugify('  Acme Website!! '), 'acme-website');
  assert.equal(slugify('Crème Brûlée'), 'creme-brulee');
  assert.equal(slugify('***'), 'project');
  assert.equal(slugify('a'.repeat(80)).length, 48);
  // A truncated slug never ends with a dangling hyphen.
  assert.equal(slugify(`${'a'.repeat(47)} b`), 'a'.repeat(47));
});

test('project names and descriptions are trimmed and bounded', () => {
  assert.equal(normalizeProjectName('  My   Project  '), 'My Project');
  assert.throws(() => normalizeProjectName('   '), /required/i);
  assert.throws(() => normalizeProjectName('x'.repeat(81)), /80 characters/);
  assert.equal(normalizeDescription('  hello  '), 'hello');
  assert.equal(normalizeDescription(undefined), '');
  assert.throws(() => normalizeDescription('x'.repeat(501)), /500 characters/);
});

test('key names default and validate', () => {
  assert.equal(normalizeKeyName(''), 'Default key');
  assert.equal(normalizeKeyName(undefined), 'Default key');
  assert.equal(normalizeKeyName('  Production  '), 'Production');
  assert.throws(() => normalizeKeyName('x'.repeat(61)), /60 characters/);
});

test('API key material returns a one-time secret, prefix and stable hash', async () => {
  const first = await createApiKeyMaterial();
  const second = await createApiKeyMaterial();
  assert.match(first.secret, /^ao_live_[0-9a-f]{48}$/);
  assert.equal(first.prefix, first.secret.slice(0, 16));
  assert.notEqual(first.secret, second.secret);
  assert.equal(first.hash, await hashApiKey(first.secret));
  assert.match(first.hash, /^[0-9a-f]{64}$/);
  // The hash is a plain SHA-256 hex digest, not the secret itself.
  assert.notEqual(first.hash, first.secret);
});
