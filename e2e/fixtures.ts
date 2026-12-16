import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect, test as base } from '@playwright/test'
import { E2E_DB } from './env'

const ROOT = path.resolve(__dirname, '..')

/** Reset the end-to-end database to the sample data (`seed --yes`), never the user's. */
export function resetDatabase(large = false) {
  const args = ['run', 'python', '-m', 'backend.app.seed', '--yes', ...(large ? ['--large'] : [])]
  execFileSync('uv', args, {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    stdio: 'pipe',
  })
}

/**
 * Every spec starts on fresh sample data, and fails on any console error (criterion 9)
 * or any request that leaves 127.0.0.1 (S11).
 */
export const test = base.extend<{ watch: void }>({
  watch: [
    async ({ page }, use) => {
      resetDatabase()
      const consoleErrors: string[] = []
      const outside: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text())
      })
      page.on('pageerror', (err) => consoleErrors.push(err.message))
      page.on('request', (req) => {
        const url = new URL(req.url())
        if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) return
        if (url.hostname !== '127.0.0.1') outside.push(req.url())
      })
      await use()
      expect(outside, 'requests that left 127.0.0.1').toEqual([])
      expect(consoleErrors, 'browser console errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
