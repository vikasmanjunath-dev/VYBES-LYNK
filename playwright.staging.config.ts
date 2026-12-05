import { defineConfig, devices } from '@playwright/test';

/** Real-backend end-to-end (T-01). Needs a staging Supabase project: see scripts/staging/run.sh. */
export default defineConfig({
  testDir: 'e2e-real',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4182', serviceWorkers: 'block', trace: 'retain-on-failure', locale: 'en-IN', timezoneId: 'Asia/Kolkata' },
  projects: [{ name: 'chromium', use: { ...devices['Pixel 7'], launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : {} } }],
  webServer: { command: 'npx vite preview --outDir dist-staging --port 4182 --strictPort', url: 'http://localhost:4182', reuseExistingServer: false, timeout: 60_000 },
});
