// Criterion 10: one click on any page switches the whole app between light and
// dark mode, and it lasts (R56–R58, concerns 19 and 20).
import type { Locator, Page } from '@playwright/test'
import { api } from './api'
import { card } from './board'
import { BASE_URL } from './env'
import { expect, test } from './fixtures'

// As a browser reports them.
const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const DARK_PANEL = 'rgb(12, 44, 56)'
const DARK_FLOATING = 'rgb(19, 55, 67)'

const toDark = (page: Page) => page.getByRole('button', { name: 'Dark mode' })
const toLight = (page: Page) => page.getByRole('button', { name: 'Light mode' })
const toggle = (page: Page) => toDark(page).or(toLight(page))
const expectPageColor = (page: Page, color: string) => expect(page.locator('body')).toHaveCSS('background-color', color)

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Not on the page')
  return box
}

test.describe('on a device set to dark', () => {
  test.use({ colorScheme: 'dark' })

  test('a first visit is still light (R57, concern 19)', async ({ page }) => {
    await page.goto('/')
    await expect(toDark(page)).toBeVisible()
    await expectPageColor(page, LIGHT_PAGE)
  })
})

test('the toggle switches the mode, and a reload keeps it (R56, R57)', async ({ page }) => {
  await page.goto('/')
  await toDark(page).click()
  await expectPageColor(page, DARK_PAGE)
  await expect(toLight(page)).toBeVisible()

  await page.reload()
  await expect(toLight(page)).toBeVisible()
  await expectPageColor(page, DARK_PAGE)

  await toLight(page).click()
  await expectPageColor(page, LIGHT_PAGE)
  await page.reload()
  await expect(toDark(page)).toBeVisible()
  await expectPageColor(page, LIGHT_PAGE)
})

test('an unrecognized saved value gives light mode (R57)', async ({ page }) => {
  await page.goto('/')
  await toDark(page).click()
  // Whatever name the app saved it under.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) localStorage.setItem(key, 'sepia')
  })
  await page.reload()
  await expect(toDark(page)).toBeVisible()
  await expectPageColor(page, LIGHT_PAGE)
})

test('with localStorage blocked, the toggle works until a reload (R57)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Access is denied', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  await expectPageColor(page, LIGHT_PAGE)
  await toDark(page).click()
  await expectPageColor(page, DARK_PAGE)
  await page.reload()
  await expect(toDark(page)).toBeVisible()
  await expectPageColor(page, LIGHT_PAGE)
})

test.describe('on every page', () => {
  test.use({ expectedConsoleErrors: [/404/] }) // The deleted record.

  test('the toggle is in the same place (R56)', async ({ page, request }) => {
    const a = api(request)
    const deleted = await a.organization({ name: 'Gone Ltd' })
    const response = await request.delete(`${BASE_URL}/api/organizations/${deleted.id}`)
    expect(response.ok()).toBe(true)
    const pages = [
      { path: '/', heading: 'Dashboard' },
      { path: '/organizations', heading: 'Organizations' },
      { path: '/contacts', heading: 'Contacts' },
      { path: '/deals', heading: 'Deals' },
      { path: '/pipeline', heading: 'Pipeline' },
      { path: `/organizations/${await a.idOf('organizations', 'Northwind Traders')}`, heading: 'Northwind Traders' },
      { path: `/contacts/${await a.idOf('contacts', 'Priya Nair')}`, heading: /^Priya Nair/ },
      { path: `/deals/${await a.idOf('deals', 'Annual support plan')}`, heading: /^Annual support plan/ },
      { path: '/nowhere', heading: 'This page does not exist' },
      { path: `/organizations/${deleted.id}`, heading: 'This record no longer exists' },
    ]
    const places = []
    for (const { path, heading } of pages) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      places.push({ path, box: await boxOf(toggle(page)) })
    }
    for (const { path, box } of places) expect(box, path).toEqual(places[0]!.box)
  })
})

test("the page is dark before the app's own code runs, so it never flashes light (R57)", async ({ page }) => {
  await page.goto('/')
  await toDark(page).click()

  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/src/main.tsx*', async (route) => {
    await held
    await route.continue()
  })
  await page.reload({ waitUntil: 'commit' })
  await expectPageColor(page, DARK_PAGE)
  await expect(page.locator('#root')).toBeEmpty()

  release()
  await expect(toLight(page)).toBeVisible()
})

test('panels, charts, dialogs, menus and toasts follow the mode (R58, concern 20)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Night Co' })
  await a.deal({ name: 'Night deal', organization_id: org.id, stage: 'new' })

  await page.goto('/')
  const axisLabel = page.locator('.chart svg text').first()
  await expect(axisLabel).toHaveCSS('fill', 'rgb(76, 113, 126)')
  await toDark(page).click()
  await expect(axisLabel).toHaveCSS('fill', 'rgb(147, 169, 177)')
  await expect(page.locator('section.panel').first()).toHaveCSS('background-color', DARK_PANEL)
  // The browser's own scrollbars and date pickers.
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')

  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByRole('dialog')).toHaveCSS('background-color', DARK_FLOATING)
  await page.keyboard.press('Escape')

  await page.goto('/pipeline')
  await expect(card(page, 'Night deal')).toHaveCSS('background-color', DARK_PANEL)
  await page.getByRole('button', { name: 'Move Night deal to another stage' }).click()
  await expect(page.getByRole('menu')).toHaveCSS('background-color', DARK_FLOATING)
  await page.getByRole('menuitem', { name: 'Qualified' }).click()
  const toast = page.locator('.toast').filter({ hasText: 'Moved Night deal from New to Qualified' })
  await expect(toast).toHaveCSS('background-color', DARK_FLOATING)
})

test('an open form keeps what was typed when the mode changes (R56)', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const name = page.getByRole('dialog').getByLabel('Name')
  await name.fill('Half typed')
  // The dialog covers the toggle, so change the root element as the toggle does.
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'))
  await expectPageColor(page, DARK_PAGE)
  await expect(name).toHaveValue('Half typed')
})

for (const { name, height } of [
  { name: 'at 1024px wide', height: 768 },
  { name: 'in a window too short for the whole rail', height: 400 },
]) {
  test(`${name}, the toggle can be reached and is clear of the sections (R5, R56)`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height })
    await page.goto('/')
    const lastSection = page.getByRole('navigation', { name: 'Sections' }).getByRole('link').last()
    const section = await boxOf(lastSection)
    expect((await boxOf(toggle(page))).y).toBeGreaterThanOrEqual(section.y + section.height)

    // From the keyboard it comes straight after the sections, and scrolls into view.
    await lastSection.focus()
    await page.keyboard.press('Tab')
    await expect(toggle(page)).toBeFocused()
    await expect(toggle(page)).toBeInViewport({ ratio: 1 })

    await toggle(page).click()
    await expectPageColor(page, DARK_PAGE)
  })
}
