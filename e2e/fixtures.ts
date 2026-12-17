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
 *
 * A test that expects an error, such as the 404 Chrome logs when an old link
 * asks for a deleted record, names it with `test.use({ expectedConsoleErrors: [/.../] })`.
 * The speed specs load `seed:large` instead with `test.use({ sampleData: 'large' })`.
 */
export const test = base.extend<{ watch: void; expectedConsoleErrors: RegExp[]; sampleData: 'normal' | 'large' }>({
  expectedConsoleErrors: [[], { option: true }],
  sampleData: ['normal', { option: true }],
  watch: [
    async ({ page, expectedConsoleErrors, sampleData }, use) => {
      resetDatabase(sampleData === 'large')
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
      const unexpected = consoleErrors.filter((text) => !expectedConsoleErrors.some((re) => re.test(text)))
      expect(unexpected, 'browser console errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
