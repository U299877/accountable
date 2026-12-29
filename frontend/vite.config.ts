import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000';
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The end-to-end tests have a cache of their own
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE,
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    // Vite would let any other website on this computer read and change records (X1)
    cors: false,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', '../scripts/*.test.mjs'],
    setupFiles: './src/test-setup.ts',
    // A leftover .only would skip the rest of its file and still pass
    allowOnly: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/test-app.tsx'],
      reporter: ['text-summary'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
