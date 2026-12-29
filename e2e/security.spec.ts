// S5, S6, S11 in the browser: the Content-Security-Policy header, a
// `javascript:` website shown as plain text, no raw HTML anywhere in the
// frontend, and (in every spec, through fixtures.ts) no request leaves
// 127.0.0.1.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { api } from './api'
import { E2E_DB } from './env'
import { expect, test } from './fixtures'

const ROOT = path.resolve(__dirname, '..')

test('every page comes with a Content-Security-Policy that allows only the app itself (S6)', async ({ page }) => {
  const response = await page.goto('/')
  const csp = response!.headers()['content-security-policy'] ?? ''
  const rules = Object.fromEntries(
    csp
      .split(';')
      .map((r) => r.trim().split(/\s+/))
      .map(([name, ...values]) => [name, values]),
  )
  expect(rules['default-src']).toEqual(["'self'"])
  expect(rules['object-src']).toEqual(["'none'"])
  expect(rules['frame-ancestors']).toEqual(["'none'"])
  expect(rules['form-action']).toEqual(["'self'"])
  // Scripts, fonts and data come from the app only; the dev server adds its own reload socket.
  expect(rules['script-src']![0]).toBe("'self'")
  expect(rules['font-src']).toEqual(["'self'", 'data:'])
  for (const source of rules['connect-src']!) expect(source).toMatch(/^('self'|ws:\/\/(127\.0\.0\.1|localhost):\d+)$/)
})

test('a javascript: website already in the database shows as plain text, not a link (S5)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Old Data Ltd' })
  // The API refuses such a website, so put it straight into the test database, as old or hand-edited data might.
  execFileSync(
    'uv',
    ['run', 'python', '-c', 'import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute("update organizations set website=? where id=?", (sys.argv[2], int(sys.argv[3]))); c.commit()', E2E_DB, 'javascript:alert(1)', String(org.id)],
    { cwd: ROOT, stdio: 'pipe' },
  )

  await page.goto(`/organizations/${org.id}`)
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByText('javascript:alert(1)')).toBeVisible()
  await expect(details.locator('a[href^="javascript:"]')).toHaveCount(0)
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0)

  await page.goto('/organizations')
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('Old Data')
  await expect(page.getByRole('cell', { name: 'javascript:alert(1)' })).toBeVisible()
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0)
})

test('the frontend never inserts raw HTML (S6)', () => {
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (/\.(tsx?|jsx?)$/.test(name)) files.push(full)
    }
  }
  walk(path.join(ROOT, 'frontend', 'src'))
  walk(path.join(ROOT, 'frontend', 'public'))
  expect(files.map((f) => path.basename(f))).toContain('theme.js')
  expect(files.length).toBeGreaterThan(20)
  const offenders = files.filter((f) => /dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write/.test(readFileSync(f, 'utf8')))
  expect(offenders).toEqual([])
})
