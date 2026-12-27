import { defineConfig, devices } from '@playwright/test';

// The shop is built with its demo data (NEXT_PUBLIC_USE_MOCK) and run on its own port, so
// the tests need no API, database or Supabase, and don't disturb a dev server on port 3000.
const PORT = 3200;
const everyBrowser = process.env.E2E_BROWSERS === 'all';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // The installed Chrome: no browser download needed.
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    // Needs `npx playwright install firefox webkit`; meant for CI.
    ...(everyBrowser
      ? [
          { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        ]
      : []),
  ],
  webServer: {
    command: 'npm run build -w apps/web && npm run start -w apps/web -- --port 3200',
    cwd: '../../..',
    url: `http://localhost:${PORT}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 400_000,
    env: { NEXT_PUBLIC_USE_MOCK: 'true', ALLOW_MOCK_BUILD: 'true', NEXT_DIST_DIR: '.next-e2e' },
  },
});
