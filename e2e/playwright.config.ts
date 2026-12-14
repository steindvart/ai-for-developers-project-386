import { defineConfig, devices } from '@playwright/test'

// Two ways to run the suite:
// - E2E_BASE_URL points at an app that is already running (`mise run e2e:docker`);
// - otherwise Playwright starts the built server itself (`mise run e2e`) on E2E_PORT
//   with the database at E2E_DATABASE_PATH.
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${requiredEnv('E2E_PORT')}`

export default defineConfig({
  testDir: './tests',
  // Bookings of every event type share one calendar, so tests run one at a time.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: '../backend/bin/server',
        url: `${baseURL}/api/health`,
        reuseExistingServer: false,
        timeout: 30_000,
        env: {
          PORT: requiredEnv('E2E_PORT'),
          DATABASE_PATH: requiredEnv('E2E_DATABASE_PATH'),
          STATIC_DIR: '../frontend/dist',
        },
      },
})

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set; run the suite with \`mise run e2e\``)
  }
  return value
}
