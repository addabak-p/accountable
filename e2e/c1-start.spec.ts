// Criterion 1: the app opens on the dashboard and every section is reachable.
// Phase 3 covers the shell, routing, brand and tables; Phase 6 adds the
// dashboard's sample-data figures.
import { expect, test } from './fixtures'

const SECTIONS = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']

test('the app opens on the dashboard with the rail and its five sections', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page).toHaveTitle('Dashboard · Accountable')
  const rail = page.getByRole('navigation', { name: 'Sections' })
  await expect(rail.getByRole('link')).toHaveText(SECTIONS)
  await expect(rail.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
})

test('the brand: Midnight rail, Sea Green active section, page background, bundled fonts', async ({ page }) => {
  await page.goto('/')
  const rail = page.getByRole('navigation', { name: 'Sections' })
  await expect(rail).toHaveCSS('background-color', 'rgb(7, 59, 76)')
  await expect(rail).toHaveCSS('width', '88px')
  await expect(rail.getByRole('link', { name: 'Dashboard' }).locator('.i')).toHaveCSS('background-color', 'rgb(6, 214, 160)')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(240, 244, 245)')
  // Each font loads from the app itself (S11): the watcher fails the test on any outside request.
  // Fonts load when first used, so ask for each one rather than relying on this page using it.
  const loaded = await page.evaluate(async () => {
    const fonts = ['400 15px "Instrument Sans"', '600 15px "Instrument Sans"', '400 21px "Instrument Serif"', '500 15px "JetBrains Mono"']
    return Promise.all(fonts.map(async (f) => (await document.fonts.load(f)).length > 0))
  })
  expect(loaded).toEqual([true, true, true, true])
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /Instrument Sans/)
})

test('the rail moves between sections, and each shows its sample data', async ({ page }) => {
  await page.goto('/')
  const rail = page.getByRole('navigation', { name: 'Sections' })

  await rail.getByRole('link', { name: 'Organizations' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible()
  await expect(page.getByText('25 organizations')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Northwind Traders', exact: true })).toBeVisible()

  await rail.getByRole('link', { name: 'Contacts' }).click()
  // 79 in the sample, less Jane Doe, who is deleted and so not listed.
  await expect(page.getByText('78 contacts')).toBeVisible()

  await rail.getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByText('59 deals')).toBeVisible()
  // Late deals carry the Late badge in the table (R26).
  await expect(page.locator('table.data .badge.alert', { hasText: 'Late' }).first()).toBeVisible()

  await rail.getByRole('link', { name: 'Pipeline' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeVisible()
  await expect(rail.getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
})

test('table search and sort work in the browser', async ({ page }) => {
  await page.goto('/organizations')
  const search = page.getByRole('searchbox', { name: 'Search organizations' })
  await search.fill('NORTH')
  await expect(page.getByText('Showing 1 of 25 organizations')).toBeVisible()
  await expect(page.locator('table.data tbody tr.row')).toHaveCount(1)
  await search.fill('')
  await page.getByRole('button', { name: 'Name' }).click() // already sorted A–Z, so this reverses
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending')
  const first = await page.locator('table.data tbody tr.row').first().locator('td').first().textContent()
  const last = await page.locator('table.data tbody tr.row').last().locator('td').first().textContent()
  expect(first!.localeCompare(last!)).toBeGreaterThan(0)
})

test('clicking a row opens the record page', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('cell', { name: 'Retail' }).first().click()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Organizations')
})

test.describe('old links', () => {
  // The API answers 404 for these, and Chrome logs every 404 as a console error.
  test.use({ expectedConsoleErrors: [/status of 404/] })

  test('a missing record shows "This record no longer exists"', async ({ page }) => {
    await page.goto('/deals/999999')
    await expect(page.getByRole('heading', { level: 1, name: 'This record no longer exists' })).toBeVisible()
    await page.getByRole('link', { name: 'Go to the dashboard' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  })
})

test('an unknown address says the page does not exist', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1, name: 'This page does not exist' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
})

test('keyboard: a skip link comes first, and focus is visible in Cerulean (R47)', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Tab')
  const dashboard = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' })
  await expect(dashboard).toBeFocused()
  await page.keyboard.press('Tab')
  const organizations = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Organizations' })
  await expect(organizations).toBeFocused()
  await expect(organizations).toHaveCSS('outline-style', 'solid')
  await expect(organizations).toHaveCSS('outline-width', '2px')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible()
  // After moving page, focus starts at the top of the new page.
  await expect(page.locator('main#main')).toBeFocused()
})
