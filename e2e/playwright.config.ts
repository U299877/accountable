import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

// Ports and a database of their own, so the tests can run while you use Accountable
// and never change your data.
const API_PORT = '8100';
const WEB_PORT = '5273';
process.env.ACCOUNTABLE_E2E_DB ??= join(mkdtempSync(join(tmpdir(), 'accountable-e2e-')), 'test.db');

const env = {
  ACCOUNTABLE_DB: process.env.ACCOUNTABLE_E2E_DB,
  ACCOUNTABLE_API_PORT: API_PORT,
  ACCOUNTABLE_WEB_PORT: WEB_PORT,
  // The same version of React as npm run dev
  NODE_ENV: 'production',
};
const cwd = join(import.meta.dirname, '..');

// Playwright's own Chromium by default, because company policies on Edge and Chrome can block pages
// or add desktop shortcuts on every run. Install it once with: npx playwright install chromium
// To use another browser, set ACCOUNTABLE_BROWSER to msedge or chrome.
export default defineConfig({
  testDir: '.',
  workers: 1,
  forbidOnly: true,
  outputDir: '../test-results',
  reporter: 'list',
  use: {
    channel: process.env.ACCOUNTABLE_BROWSER ?? 'chromium',
    baseURL: `http://localhost:${WEB_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port ${API_PORT} --log-level warning`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      cwd,
      env,
    },
    { command: 'node node_modules/vite/bin/vite.js frontend', url: `http://127.0.0.1:${WEB_PORT}`, cwd, env },
  ],
});
