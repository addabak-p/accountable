import { defineConfig } from '@playwright/test'
import { API_PORT, BASE_URL, E2E_DB, WEB_PORT } from './e2e/env'

const env = {
  ...process.env,
  ACCOUNTABLE_DB: E2E_DB,
  ACCOUNTABLE_API_PORT: String(API_PORT),
  ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
} as Record<string, string>

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // A leftover test.only would quietly skip every other test: fail instead.
  forbidOnly: true,
  // CI uploads the HTML report when the checks fail (.github/workflows/ci.yml).
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 60_000,
  use: {
    baseURL: BASE_URL,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn backend.app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // --bypass-lock: Vite allows one dev server per project; the tests' own one must run beside `npm run dev`.
      command: 'npx vite frontend --bypass-lock',
      url: BASE_URL,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
