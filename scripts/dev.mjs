// Starts Accountable: npm run dev
// Uses only what comes with Node.js, because it runs before any package is installed.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const API_PORT = 8000;
const WEB_PORT = 5173;
const address = `http://localhost:${WEB_PORT}`;
const windows = process.platform === 'win32';
const children = [];
let stopping = false;

function stop(code, message) {
  if (stopping) return;
  stopping = true;
  if (message) console.error(`\n${message}\n`);
  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    // On Windows, stopping uv alone would leave the backend it started running.
    if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  }
  process.exit(code);
}

function run(command, args, failure) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) stop(1, failure);
}

function portTaken(port) {
  const inUse = (host) =>
    new Promise((resolve) => {
      const socket = connect({ port, host, timeout: 1000 });
      const done = (taken) => {
        socket.destroy();
        resolve(taken);
      };
      socket
        .on('connect', () => done(true))
        .on('error', () => done(false))
        .on('timeout', () => done(false));
    });
  return Promise.all([inUse('127.0.0.1'), inUse('::1')]).then((found) => found.includes(true));
}

function packagesOutOfDate() {
  const installed = `${root}node_modules/.package-lock.json`;
  return !existsSync(installed) || statSync(`${root}package-lock.json`).mtimeMs > statSync(installed).mtimeMs;
}

function start(name, command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
      ...process.env,
      ACCOUNTABLE_API_PORT: String(API_PORT),
      ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
      // React's development version is several times slower, too slow for S5 with a lot of records.
      // To work on the frontend with it, set NODE_ENV to development.
      NODE_ENV: process.env.NODE_ENV ?? 'production',
    },
  });
  child.on('error', () => stop(1, `The ${name} couldn't start.`));
  child.on('exit', () => stop(1, `The ${name} stopped, so Accountable has closed. Any error is shown above.`));
  children.push(child);
}

async function answers(url) {
  for (const deadline = Date.now() + 60_000; Date.now() < deadline;) {
    try {
      if ((await fetch(url)).ok) return true;
    } catch {
      // Not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

if (Number(process.versions.node.split('.')[0]) < 24) {
  stop(
    1,
    `Accountable needs Node.js 24 or later, and this is ${process.versions.node}. Get it from https://nodejs.org`,
  );
}
if (spawnSync('uv', ['--version']).status !== 0) {
  stop(
    1,
    "Accountable needs uv, which isn't installed. Get it from https://docs.astral.sh/uv/ then open a new terminal.",
  );
}
for (const port of [API_PORT, WEB_PORT]) {
  if (await portTaken(port)) {
    stop(1, `Port ${port} is already in use. Accountable may be running in another window. Close it, then try again.`);
  }
}
if (packagesOutOfDate()) {
  console.log('Installing packages. This needs the internet and can take a few minutes the first time.');
  if (!process.env.npm_execpath) stop(1, 'Start Accountable with: npm run dev');
  run(
    process.execPath,
    [process.env.npm_execpath, 'install', '--no-fund', '--no-audit'],
    "The packages couldn't be installed. Check your internet connection, then try again.",
  );
}
run(
  'uv',
  ['sync', '--locked', '--quiet'],
  "The backend's packages couldn't be installed. Check your internet connection, then try again.",
);

start('backend', 'uv', [
  'run',
  '--no-sync',
  'uvicorn',
  'app.main:app',
  '--app-dir',
  'backend',
  '--host',
  '127.0.0.1',
  '--port',
  String(API_PORT),
  '--log-level',
  'warning',
]);
const tooSlow = 'Accountable took too long to start. Any error is shown above.';
if (!(await answers(`http://127.0.0.1:${API_PORT}/api/health`))) stop(1, tooSlow);

start('frontend', process.execPath, ['node_modules/vite/bin/vite.js', 'frontend', '--logLevel', 'warn']);

if (await answers(`${address}/api/health`))
  console.log(`\nAccountable is ready. Open ${address}\nTo stop it, press Ctrl+C.\n`);
else stop(1, tooSlow);
