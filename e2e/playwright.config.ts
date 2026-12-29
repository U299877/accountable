import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { READY, stackFor } from '../scripts/test-plan.mjs';

// scripts/check.mjs makes one temporary folder and passes it down. Without it,
// a test that resets its database could reach the real one.
const folder = process.env.ACCOUNTABLE_TEST_FOLDER;
if (!folder) throw new Error('Run these tests with npm run test:e2e, which gives them databases of their own.');

// Each worker reads this file again, and finds its own servers here
const { webPort } = stackFor(Number(process.env.TEST_PARALLEL_INDEX ?? 0), folder);
const root = join(import.meta.dirname, '..');

// Playwright's own Chromium by default, because company policies on Edge and Chrome can block pages
// or add desktop shortcuts on every run. Install it once with: npx playwright install chromium
// To use another browser, set ACCOUNTABLE_BROWSER to msedge or chrome.
export default defineConfig({
  testDir: '.',
  // The tests in a file share its records, so only whole files run side by side
  workers: Number(process.env.ACCOUNTABLE_TEST_WORKERS),
  forbidOnly: true,
  outputDir: '../test-results',
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.ACCOUNTABLE_TEST_REPORT }],
    [
      'html',
      { outputFolder: join(root, 'playwright-report', String(process.env.ACCOUNTABLE_TEST_PROJECT)), open: 'never' },
    ],
  ],
  projects: [
    { name: 'main', testIgnore: 'speed.spec.ts' },
    { name: 'speed', testMatch: 'speed.spec.ts' },
  ],
  use: {
    channel: process.env.ACCOUNTABLE_BROWSER ?? 'chromium',
    baseURL: `http://localhost:${webPort}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/test-servers.mjs',
    wait: { stdout: new RegExp(READY) },
    cwd: root,
    env: {
      // The same version of React as npm run dev
      NODE_ENV: 'production',
      // Apart from the cache npm run dev uses, so that a running copy isn't disturbed
      ACCOUNTABLE_VITE_CACHE: join(root, 'node_modules', '.vite-test'),
    },
  },
});
