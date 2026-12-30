import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * `wrangler dev` needs the assets directory from wrangler.jsonc (`./dist`) to exist.
 * During development the UI is served by Vite on :5173, so a placeholder index.html is
 * enough to let the Worker boot on :8787 before the first production build.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const indexFile = path.join(dist, 'index.html');

if (!existsSync(indexFile)) {
  mkdirSync(dist, { recursive: true });
  writeFileSync(
    indexFile,
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>AnyOAuth Starter API</title></head><body><p>This is the placeholder asset for local API development. The UI runs on <a href="http://localhost:5173">http://localhost:5173</a> (Vite), and <code>npm run build</code> writes the production bundle here.</p></body></html>\n',
  );
  console.log('[ensure-dist] created placeholder dist/index.html for local API development');
}
