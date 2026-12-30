import { spawn } from 'node:child_process';
import process from 'node:process';

/**
 * `npm run dev` starts both halves of the stack:
 *   - dev:api -> wrangler dev on http://localhost:8787 (Hono API + AnyOAuth handler + local D1)
 *   - dev:web -> Vite on http://localhost:5173 (React app, proxies /api to :8787)
 *
 * Each script is spawned in its own process group (detached on POSIX) so that stopping the
 * pairing also stops the grandchildren (vite, wrangler, workerd, esbuild) instead of leaving
 * them holding ports 5173 / 8787. If either process exits, the other is stopped too.
 */
const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';
const children = [];
let shuttingDown = false;

function stop(child) {
  if (child.exitCode !== null || !child.pid) return;
  if (isWindows) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      /* already gone */
    }
  }
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) stop(child);
  const timer = setTimeout(() => process.exit(code), 1200);
  timer.unref();
}

function launch(script) {
  const child = spawn(npm, ['run', script], {
    stdio: 'inherit',
    env: process.env,
    detached: !isWindows,
  });
  children.push(child);
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.log(`\n[dev] ${script} stopped (${signal ?? `exit ${code}`}); shutting down the other process.`);
    shutdown(code && code !== 0 ? code : 0);
  });
  child.on('error', (error) => {
    console.error(`[dev] failed to start ${script}:`, error);
    shutdown(1);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

launch('dev:api');
launch('dev:web');
