import { defineConfig, devices } from '@playwright/test';

// End-to-end tests of the administration (B27). They run against the API of the end-to-end
// server (coach-backend: npm run e2e:server), which the admin reaches through VITE_API_URL.
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5180/admin/',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    acceptDownloads: true,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --port 5180 --strictPort',
    url: 'http://localhost:5180/admin/',
    reuseExistingServer: true,
    timeout: 120000,
  },
});
