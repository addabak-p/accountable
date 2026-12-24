// R47: everything can be done from the keyboard, and the focus is always
// visible. On every screen this tabs through the page and checks each stop
// is on screen with a 2px focus ring; then it does whole tasks by keyboard.
import type { Page } from '@playwright/test'
import { api } from './api'
import { expect, test } from './fixtures'

interface Stop {
  what: string
  visible: boolean
  ring: boolean
}

/** Where focus is, whether it can be seen, and whether it (or its search box) shows a ring. */
const currentStop = (page: Page) =>
  page.evaluate((): Stop | null => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return null
    const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? ''
    const what = `${el.tagName.toLowerCase()}${el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : ''} "${label}"`
    const box = el.getBoundingClientRect()
    const visible = box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'
    const ringOn = (node: Element) => {
      const s = getComputedStyle(node)
      return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2
    }
    // A search box draws the ring around itself while its input has focus.
    const box2 = el.closest('.search')
    return { what, visible, ring: ringOn(el) || (box2 !== null && ringOn(box2)) }
  })

/** Tab through the page (until focus comes back round, or `max` stops) and return every stop. */
async function tabThrough(page: Page, max = 60) {
  const stops: Stop[] = []
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab')
    const stop = await currentStop(page)
    if (!stop) break
    if (stops.length > 2 && stop.what === stops[0]!.what) break
    stops.push(stop)
  }
  return stops
}

const SCREENS = [
  { name: 'dashboard', path: '/', ready: '.kpi' },
  { name: 'organizations', path: '/organizations', ready: 'table.data tr.row' },
  { name: 'contacts', path: '/contacts', ready: 'table.data tr.row' },
  { name: 'deals', path: '/deals', ready: 'table.data tr.row' },
  { name: 'pipeline', path: '/pipeline', ready: 'article.card' },
]

for (const screen of SCREENS) {
  test(`${screen.name}: every Tab stop is visible and shows the focus ring (R47)`, async ({ page }) => {
    await page.goto(screen.path)
    await expect(page.locator(screen.ready).first()).toBeVisible()
    const stops = await tabThrough(page)
    expect(stops.length).toBeGreaterThan(8)
    // The skip link comes first.
    expect(stops[0]!.what).toContain('Skip to content')
    expect(stops.filter((s) => !s.visible).map((s) => s.what), 'hidden stops').toEqual([])
    expect(stops.filter((s) => !s.ring).map((s) => s.what), 'stops with no visible ring').toEqual([])
  })
}

test('record pages: every Tab stop is visible and shows the focus ring (R47)', async ({ page, request }) => {
  const a = api(request)
  for (const kind of ['organizations', 'contacts', 'deals'] as const) {
    const id = await a.idOf(kind, kind === 'organizations' ? 'Northwind Traders' : kind === 'contacts' ? 'Priya Nair' : 'Annual support plan')
    await page.goto(`/${kind}/${id}`)
    await expect(page.getByRole('region', { name: 'Details' })).toBeVisible()
    const stops = await tabThrough(page)
    expect(stops.length, kind).toBeGreaterThan(5)
    expect(stops.filter((s) => !s.visible).map((s) => s.what), `${kind}: hidden stops`).toEqual([])
    expect(stops.filter((s) => !s.ring).map((s) => s.what), `${kind}: stops with no visible ring`).toEqual([])
  }
})

test('add, find, open, edit and delete an organization with the keyboard only (R47, R50)', async ({ page }) => {
  await page.goto('/organizations')
  await expect(page.locator('table.data tr.row').first()).toBeVisible()

  // Add: the Add button, then type into the form and press Enter.
  await page.getByRole('button', { name: 'Add organization' }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Name')).toBeFocused()
  await page.keyboard.type('Keyboard Only Ltd')
  await page.keyboard.press('Tab')
  await page.keyboard.type('keyboard.example')
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  // Focus goes back to the button that opened the form.
  await expect(page.getByRole('button', { name: 'Add organization' })).toBeFocused()

  // Find it with `/`-free typing in the table search, then Tab to its link and open it.
  await page.getByRole('searchbox', { name: 'Search organizations' }).focus()
  await page.keyboard.type('keyboard only')
  await page.keyboard.press('Tab')
  for (let i = 0; i < 10 && !(await page.getByRole('link', { name: 'Keyboard Only Ltd' }).evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  await expect(page.getByRole('link', { name: 'Keyboard Only Ltd' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Keyboard Only Ltd', level: 1 })).toBeVisible()
  // Saved with https:// added, though Enter was pressed in the website field.
  await expect(page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'keyboard.example' })).toHaveAttribute('href', 'https://keyboard.example/')

  // Edit, then Escape closes without saving and focus returns.
  const edit = page.getByRole('button', { name: 'Edit organization' })
  await edit.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(edit).toBeFocused()

  // Delete from the keyboard.
  await page.getByRole('button', { name: 'Delete organization' }).focus()
  await page.keyboard.press('Enter')
  const confirm = page.getByRole('dialog', { name: /Delete Keyboard Only Ltd/ })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Delete organization' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/organizations$/)
})

test('the rail, the skip link and the dashboard search work from the keyboard (R47, R54)', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.locator('table.data tr.row').first()).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()

  // To the Dashboard through the rail.
  const dashboard = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' })
  await dashboard.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('/')
  await page.keyboard.type('route planning')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Route planning', level: 1 })).toBeVisible()
})

test('tables: "/" and the arrow keys find and open a record, from a fresh page (R47)', async ({ page }) => {
  for (const [path, search, name] of [
    ['/organizations', 'northwind', 'Northwind Traders'],
    ['/contacts', 'priya', 'Priya Nair'],
    ['/deals', 'annual support', 'Annual support plan'],
  ] as const) {
    await page.goto(path)
    await expect(page.locator('table.data tr.row').first()).toBeVisible()
    await page.keyboard.press('/')
    await page.keyboard.type(search)
    await expect(page.locator('table.data tr.row')).toHaveCount(1)
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('link', { name })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  }
})

test('tables: holding Down goes through a long list, keeping the focused row in view (R47)', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.locator('table.data tr.row').first()).toBeVisible()
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(page.locator(`table.data tr[data-index="${i}"] a:focus`)).toHaveCount(1)
  }
  await expect(page.locator('table.data a:focus')).toBeInViewport({ ratio: 1 })
})

test('deal page: focus stays on the stage button while its change is saved and after (R47)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Focus Co' })
  const deal = await a.deal({ name: 'Focus deal', organization_id: org.id })
  let moves = 0
  await page.route('**/api/deals/*/move', async (route) => {
    moves += 1
    await new Promise((r) => setTimeout(r, 500))
    await route.continue()
  })
  await page.goto(`/deals/${deal.id}`)
  const stage = (name: string) => page.getByRole('group', { name: 'Stage' }).getByRole('button', { name })
  await expect(stage('New')).toHaveAttribute('aria-pressed', 'true')
  for (let i = 0; i < 60 && !(await stage('Qualified').evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(stage('Qualified')).toHaveAttribute('aria-disabled', 'true')
  await expect(stage('Qualified')).toBeFocused()
  await page.keyboard.press('Enter') // While it saves, a second press does nothing.
  await expect(stage('Qualified')).toHaveAttribute('aria-pressed', 'true')
  await expect(stage('Qualified')).toBeFocused()
  expect((await currentStop(page))?.ring).toBe(true)
  await expect(stage('Qualified')).not.toHaveAttribute('aria-disabled', 'true')
  expect(moves).toBe(1)
})
