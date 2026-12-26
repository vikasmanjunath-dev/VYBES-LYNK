import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a production build in DEMO MODE (in-browser backend), so they need no
 * Supabase project. Set PW_CHROME_PATH to use an already-installed Chrome/Chromium instead of
 * Playwright's downloaded one.
 */
process.env.TZ = 'Asia/Kolkata';   // specs build local times in Node; they must match the browser's timezoneId

const PORT = Number(process.env.PW_PORT ?? 4173);   // set PW_PORT when another run already holds 4173

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Pixel 7'],
        launchOptions: {
          executablePath: process.env.PW_CHROME_PATH || undefined,
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        },
      },
    },
  ],
  webServer: {
    command: `VITE_DEMO_MODE=true VITE_E2E_FAULTS=true npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
