/**
 * Input normalisation shared by the Hono API routes and the D1 helpers.
 * Every function either returns a clean value or throws an Error whose message is safe to show.
 */

export function slugify(value) {
  const slug = String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return slug || 'project';
}

export function normalizeProjectName(value) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Project name is required.');
  if (name.length > 80) throw new Error('Project name must be 80 characters or fewer.');
  return name;
}

export function normalizeDescription(value) {
  const description = String(value ?? '').trim();
  if (description.length > 500) throw new Error('Description must be 500 characters or fewer.');
  return description;
}

export function normalizeKeyName(value) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!name) return 'Default key';
  if (name.length > 60) throw new Error('Key name must be 60 characters or fewer.');
  return name;
}
