// Runs the checks in stages, then prints one summary. It fails if any of them failed.
//
//   npm run check          everything
//   npm run check:quick    without the end-to-end and speed tests
//   npm test               the types and every test, without the code checks
//   npm run test:e2e       the end-to-end and speed tests
//
// Add -- --failures-only to see only what failed, then the summary.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism, tmpdir, totalmem } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, runSync, start } from './processes.mjs';
import { chooseWorkers } from './test-plan.mjs';
import { readPlaywright, readPytest, readVitest, summarize } from './test-report.mjs';

const { values: options } = parseArgs({
  options: {
    quick: { type: 'boolean', default: false },
    tests: { type: 'boolean', default: false },
    browser: { type: 'boolean', default: false },
    'failures-only': { type: 'boolean', default: false },
  },
});

const node = process.execPath;
const bin = (...parts) => path.join(ROOT, 'node_modules', ...parts);
const python = (...args) => ({ command: 'uv', args: ['run', '--no-sync', ...args] });

// The root holds TypeScript 6 for typescript-eslint, which can't read TypeScript 7 yet,
// so the type check asks for the frontend's own.
const frontendRequire = createRequire(path.join(ROOT, 'frontend', 'package.json'));
const tsc = path.join(path.dirname(frontendRequire.resolve('typescript/package.json')), 'bin', 'tsc');

const folder = mkdtempSync(path.join(tmpdir(), 'accountable-test-'));
const report = (name) => path.join(folder, name);
const text = (name) => readFileSync(report(name), 'utf8');

const secrets = (name, kind) => ({
  name,
  command: 'gitleaks',
  args: [kind, '--redact', '--no-banner', '--verbose'],
  missing:
    "The secrets check needs gitleaks, which isn't installed. Get it from https://github.com/gitleaks/gitleaks#installing then open a new terminal.",
});

const codeChecks = [
  { name: 'Prettier', command: node, args: [bin('prettier', 'bin', 'prettier.cjs'), '--check', '.'] },
  { name: 'ESLint', command: node, args: [bin('eslint', 'bin', 'eslint.js'), '--max-warnings=0', '.'] },
  { name: 'Black', ...python('black', '--check', 'backend') },
  { name: 'isort', ...python('isort', '--check', 'backend') },
  { name: 'Ruff', ...python('ruff', 'check', 'backend') },
  secrets('Secrets in git history', 'git'),
  secrets('Secrets in files', 'dir'),
];

const unitLayers = [
  { name: 'Frontend types', command: node, args: [tsc, '--noEmit', '-p', 'frontend'] },
  { name: 'Backend types', ...python('ty', 'check') },
  {
    name: 'Backend',
    ...python(
      'pytest',
      '-q',
      '--ignore=backend/tests/test_speed.py',
      '--cov',
      '--cov-report=term:skip-covered',
      `--junit-xml=${report('backend.xml')}`,
    ),
    env: { COVERAGE_FILE: report('.coverage') },
    read: () => readPytest(text('backend.xml')),
  },
  {
    name: 'Frontend',
    command: node,
    args: [
      bin('vitest', 'vitest.mjs'),
      'run',
      '--root',
      'frontend',
      '--coverage.enabled',
      `--coverage.reportsDirectory=${report('frontend-coverage')}`,
      '--reporter=default',
      '--reporter=json',
      `--outputFile.json=${report('frontend.json')}`,
    ],
    read: () => readVitest(text('frontend.json'), ROOT),
  },
];

function browserLayer(name, project, workers) {
  return {
    name,
    command: node,
    args: [
      bin('@playwright', 'test', 'cli.js'),
      'test',
      '--config',
      'e2e/playwright.config.ts',
      `--project=${project}`,
    ],
    live: true,
    env: {
      ACCOUNTABLE_TEST_FOLDER: folder,
      ACCOUNTABLE_TEST_WORKERS: String(workers),
      ACCOUNTABLE_TEST_PROJECT: project,
      ACCOUNTABLE_TEST_REPORT: report(`${project}.json`),
    },
    read: () => readPlaywright(text(`${project}.json`)),
  };
}

const backendSpeed = {
  name: 'Backend speed',
  ...python('pytest', '-q', 'backend/tests/test_speed.py', `--junit-xml=${report('speed.xml')}`),
  read: () => readPytest(text('speed.xml')),
};

function run(layer) {
  const began = performance.now();
  // Captured output loses its color unless the program is told it's still wanted
  const color = process.stdout.isTTY && !process.env.NO_COLOR ? { FORCE_COLOR: '1' } : {};
  return new Promise((resolve) => {
    const child = start(layer.command, layer.args, {
      env: { ...process.env, ...(layer.live ? {} : color), ...layer.env },
      stdio: layer.live ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout?.on('data', (chunk) => (output += chunk));
    child.stderr?.on('data', (chunk) => (output += chunk));
    child.once('error', (error) => {
      output += error.code === 'ENOENT' && layer.missing ? layer.missing : error.message;
      resolve({ code: 1, output });
    });
    child.once('close', (code) => resolve({ code, output }));
  }).then(({ code, output }) => {
    if (!layer.live && !(options['failures-only'] && code === 0)) console.log(`\n${layer.name}\n${output.trimEnd()}`);
    return {
      name: layer.name,
      code,
      ms: performance.now() - began,
      runsTests: Boolean(layer.read),
      results: resultsOf(layer),
    };
  });
}

function resultsOf(layer) {
  try {
    return layer.read?.() ?? null;
  } catch {
    // Nothing written, or something unreadable. The summary counts both as a failure.
    return null;
  }
}

/** The end-to-end tests side by side, then the timings on a quiet computer. */
async function runBrowserTests() {
  const workers = chooseWorkers({
    cores: availableParallelism(),
    memoryGb: totalmem() / 2 ** 30,
    requested: process.env.ACCOUNTABLE_TEST_WORKERS,
  });
  console.log(`\nEnd-to-end tests, on ${workers} ${workers === 1 ? 'worker' : 'workers'}\n`);
  const endToEnd = await run(browserLayer('End-to-end', 'main', workers));
  console.log('\nSpeed tests, on their own\n');
  return [endToEnd, await run(browserLayer('Browser speed', 'speed', 1)), await run(backendSpeed)];
}

async function runEverything() {
  if (runSync('uv', ['sync', '--locked', '--quiet']).status !== 0) {
    throw new Error("The backend's packages couldn't be installed.");
  }
  const quick = options.browser ? [] : [...(options.tests ? [] : codeChecks), ...unitLayers];
  const finished = await Promise.all(quick.map(run));
  return options.quick ? finished : [...finished, ...(await runBrowserTests())];
}

const began = performance.now();
try {
  const summary = summarize(await runEverything(), performance.now() - began);
  console.log(summary.text);
  process.exitCode = summary.passed ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
}
