import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { stop } from '../scripts/processes.mjs';
import { stackFor } from '../scripts/test-plan.mjs';

const cwd = join(import.meta.dirname, '..');

/** This worker's own servers and database. */
export function stack() {
  const folder = process.env.ACCOUNTABLE_TEST_FOLDER;
  if (!folder) throw new Error('The tests have no database of their own');
  return stackFor(Number(process.env.TEST_PARALLEL_INDEX), folder);
}

/** Without the worker's database, the commands would use the real one. */
const env = () => ({ ...process.env, ACCOUNTABLE_DB: stack().database });

/** Runs npm run seed or npm run seed:empty while the app is open. */
export function reset(command: 'seed' | 'seed:empty') {
  const result = spawnSync(`npm run ${command} -- --yes`, { cwd, env: env(), shell: true, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stdout + result.stderr);
}

/** Starts a second backend on the same database, and reads an address from it, as after a restart. */
export async function readAfterRestart(path: string) {
  const port = String(stack().restartPort);
  const args = [
    'run',
    '--no-sync',
    'uvicorn',
    'app.main:app',
    '--app-dir',
    'backend',
    '--port',
    port,
    '--log-level',
    'warning',
  ];
  const backend = spawn('uv', args, { cwd, env: env(), stdio: 'ignore' });
  try {
    for (const deadline = Date.now() + 20_000; Date.now() < deadline;) {
      const response = await fetch(`http://127.0.0.1:${port}/api${path}`).catch(() => null);
      if (response) return await response.json();
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("The second backend didn't start");
  } finally {
    stop(backend);
  }
}

/** Fills the database with the most data one salesperson would have (S5). */
export function fillWithTheMost() {
  const result = spawnSync('uv', ['run', '--no-sync', '--directory', 'backend', 'python', '-m', 'tests.big_data'], {
    cwd,
    env: env(),
    encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error(result.stdout + result.stderr);
}
