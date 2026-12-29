// Starts a backend and a Vite server for each Playwright worker, all at once.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, runSync, start, stop } from './processes.mjs';
import { READY, stackFor } from './test-plan.mjs';

const WAIT_MS = 60_000;
const vite = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const workers = Number(process.env.ACCOUNTABLE_TEST_WORKERS);
const servers = [];

function stopEverything(message) {
  console.error(message);
  for (const { child } of servers) stop(child);
  process.exit(1);
}

function startStack(index) {
  const stack = stackFor(index, process.env.ACCOUNTABLE_TEST_FOLDER);
  mkdirSync(path.dirname(stack.database), { recursive: true });
  const env = {
    ...process.env,
    ACCOUNTABLE_DB: stack.database,
    ACCOUNTABLE_WEB_PORT: String(stack.webPort),
    ACCOUNTABLE_API_PORT: String(stack.apiPort),
  };
  const backend = ['run', '--no-sync', 'uvicorn', 'app.main:app', '--app-dir', 'backend'];
  const address = ['--host', '127.0.0.1', '--port', String(stack.apiPort), '--log-level', 'warning'];
  servers.push(
    { url: `http://127.0.0.1:${stack.apiPort}/api/health`, child: start('uv', [...backend, ...address], { env }) },
    {
      url: `http://127.0.0.1:${stack.webPort}/`,
      child: start(process.execPath, [vite, 'frontend', '--logLevel', 'warn', '--bypass-lock'], { env }),
    },
  );
}

async function waitFor(url) {
  for (const deadline = Date.now() + WAIT_MS; Date.now() < deadline;) {
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  stopEverything(`The test server for ${url} didn't start in time.`);
}

// Servers sharing an empty cache would all try to fill it, so it's filled first. That's also
// why they can go past Vite's lock, which stops two servers from writing to one cache.
if (runSync(process.execPath, [vite, 'optimize', 'frontend', '--logLevel', 'warn']).status !== 0) {
  stopEverything("The frontend couldn't be prepared for the tests.");
}
for (let index = 0; index < workers; index += 1) startStack(index);
for (const { child, url } of servers) {
  child.on('exit', () => stopEverything(`The test server for ${url} stopped. Is something else using its port?`));
}
await Promise.all(servers.map(({ url }) => waitFor(url)));
console.log(READY);
