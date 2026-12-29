// Starts and stops other programs, the same way on Windows, Mac and Linux.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');

const windows = process.platform === 'win32';

/** Windows can't start npm on its own, because it's a script and not a program. */
const commandFor = (name, args) =>
  windows && name === 'npm' ? ['cmd.exe', ['/d', '/s', '/c', 'npm', ...args]] : [name, args];

export function start(name, args, options = {}) {
  return spawn(...commandFor(name, args), { cwd: ROOT, stdio: 'inherit', ...options });
}

export function runSync(name, args, options = {}) {
  return spawnSync(...commandFor(name, args), { cwd: ROOT, stdio: 'inherit', ...options });
}

export function stop(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  // On Windows, stopping uv alone would leave the backend it started running
  if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill();
}
