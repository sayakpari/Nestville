import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env.CI);

/**
 * End-to-end flows against the real API (in-memory MongoDB, freshly seeded) and the Vite app.
 * Locally the installed Microsoft Edge is used (Smart App Control blocks Playwright's Chromium).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
    ...(CI ? {} : { channel: 'msedge' }),
  },
  webServer: [
    {
      command: 'npm run dev -w @nestville/api',
      cwd: '../..',
      url: 'http://localhost:4000/api/v1/health',
      reuseExistingServer: !CI,
      timeout: 180_000,
      env: { AUTO_APPROVE: 'false' },
    },
    {
      command: 'npm run dev -w @nestville/web',
      cwd: '../..',
      url: 'http://localhost:5173',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
