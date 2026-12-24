// Criterion 6: the dashboard's figures match the data and change when the
// data does (R39–R46); the chart summaries and tables (R51); the dashboard
// search (R54). The KPI and month figures are worked out here from the deals
// list, so this checks the server's arithmetic as well as the page.
import type { Page } from '@playwright/test'
import { api, isoDay } from './api'
import { expect, test } from './fixtures'

interface DealRow {
  id: number
  name: string
  stage: string
  value_cents: number
  probability: number
  close_date: string | null
  late: boolean
}

const OPEN = ['new', 'qualified', 'proposal', 'negotiation']

/** As the app shows money: US$48,500, or US$48,500.50 when there are cents. */
const usd = (cents: number) =>
  `US$${(cents / 100).toLocaleString('en-US', cents % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })}`

const month = (offset: number) => {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function figures(deals: DealRow[]) {
  const open = deals.filter((d) => OPEN.includes(d.stage))
  const wonIn = (m: string) => deals.filter((d) => d.stage === 'won' && d.close_date?.startsWith(m) && d.close_date <= isoDay(0))
  const sum = (ds: DealRow[]) => ds.reduce((s, d) => s + d.value_cents, 0)
  return {
    revenueThisMonth: sum(wonIn(month(0))),
    revenueLastMonth: sum(wonIn(month(-1))),
    wonThisMonth: wonIn(month(0)).length,
    wonLastMonth: wonIn(month(-1)).length,
    openValue: sum(open),
    openCount: open.length,
    expected: open.reduce((s, d) => s + Math.round((d.value_cents * d.probability) / 100), 0),
    late: deals.filter((d) => d.late).length,
    monthly: Array.from({ length: 12 }, (_, i) => month(i - 11)).map((m) => ({ revenue: sum(wonIn(m)), won: wonIn(m).length })),
  }
}

const tile = (page: Page, label: string) => page.locator('.kpi').filter({ has: page.getByRole('heading', { name: label }) })
const panel = (page: Page, title: string) => page.locator('section.panel').filter({ has: page.getByRole('heading', { name: title, level: 2 }) })

test('the KPI tiles and month charts match the deals (R39–R41, R46)', async ({ page, request }) => {
  const f = figures(await api(request).get<DealRow[]>('/deals'))
  await page.goto('/')

  await expect(tile(page, 'Revenue won this month').locator('.value')).toHaveText(usd(f.revenueThisMonth))
  // The comparison says it's last month, so it can't be taken for this month's figure.
  const lastMonth = new Date(`${month(-1)}-01T00:00`).toLocaleString('en-US', { month: 'long' })
  await expect(tile(page, 'Revenue won this month').locator('.cmp')).toHaveText(`Last month (${lastMonth}): ${usd(f.revenueLastMonth)}`)
  await expect(tile(page, 'Deals won this month').locator('.cmp')).toHaveText(`Last month (${lastMonth}): ${f.wonLastMonth}`)
  await expect(tile(page, 'Deals won this month').locator('.value')).toHaveText(String(f.wonThisMonth))
  await expect(tile(page, 'Open pipeline').locator('.value')).toHaveText(usd(f.openValue))
  await expect(tile(page, 'Open pipeline').locator('.cmp')).toContainText(`${f.openCount} open deals`)
  await expect(tile(page, 'Open pipeline').locator('.cmp')).toContainText(`${f.late} Late`)
  await expect(tile(page, 'Expected revenue').locator('.value')).toHaveText(usd(f.expected))

  // R51: the table view has the same numbers as the chart, one row per month.
  const revenue = panel(page, 'Revenue won')
  await expect(revenue.locator('figure svg')).toBeVisible()
  await expect(revenue).toContainText(usd(f.monthly.reduce((s, m) => s + m.revenue, 0)))
  await revenue.getByRole('button', { name: 'Show as table' }).click()
  const revenueCells = await revenue.locator('tbody td').allTextContents()
  expect(revenueCells).toEqual(f.monthly.map((m) => usd(m.revenue)))
  await revenue.getByRole('button', { name: 'Show as chart' }).click()
  await expect(revenue.locator('figure svg')).toBeVisible()

  const won = panel(page, 'Deals won')
  await won.getByRole('button', { name: 'Show as table' }).click()
  expect(await won.locator('tbody td').allTextContents()).toEqual(f.monthly.map((m) => String(m.won)))
})

test('every chart has a text summary and a table (R51)', async ({ page }) => {
  await page.goto('/')
  for (const title of ['Revenue won', 'Deals won', 'Sales funnel', 'Open pipeline']) {
    const p = panel(page, title)
    const figure = p.getByRole('figure', { name: title })
    await expect(figure).toBeVisible()
    const describedBy = await figure.getAttribute('aria-describedby')
    const summary = (await page.locator(`[id="${describedBy}"]`).textContent()) ?? ''
    expect(summary.length, `${title} summary`).toBeGreaterThan(20)
    await p.getByRole('button', { name: 'Show as table' }).click()
    await expect(p.getByRole('table')).toBeVisible()
    await expect(figure).toHaveCount(0)
  }
})

test('the funnel and the open pipeline match the API, and the pipeline links to the board (R42, R43)', async ({ page, request }) => {
  const dashboard = await api(request).get<{
    funnel: { stage: string; count: number }[]
    pipeline: { stage: string; count: number; value_cents: number }[]
  }>('/dashboard')
  await page.goto('/')
  const funnel = panel(page, 'Sales funnel')
  await expect(funnel.locator('.frow .bar')).toHaveText(dashboard.funnel.map((f) => `${f.count} deals`))
  await expect(funnel).toContainText('Value of deals that reached each stage in the last 12 months.')

  const pipeline = panel(page, 'Open pipeline')
  await expect(pipeline.locator('.legend .v')).toHaveText(dashboard.pipeline.map((p) => usd(p.value_cents)))
  await pipeline.locator('.legend').getByRole('link', { name: /^Proposal/ }).click()
  await expect(page).toHaveURL(/\/pipeline$/)
  await page.goBack()
  await panel(page, 'Open pipeline').getByRole('link', { name: 'Open board →' }).click()
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible()
})

test('winning a deal and adding a follow-up change the dashboard (R44, R46)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Dashboard Co' })
  const deal = await a.deal({ name: 'Big win', organization_id: org.id, stage: 'negotiation', value_cents: 12_345_00 })
  const before = figures(await a.get<DealRow[]>('/deals'))

  // Win it on its page, then come back to the dashboard.
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Won' }).click()
  await expect(page.getByText('Moved Big win from Negotiation to Won')).toBeVisible()
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(tile(page, 'Revenue won this month').locator('.value')).toHaveText(usd(before.revenueThisMonth + 12_345_00))
  await expect(tile(page, 'Deals won this month').locator('.value')).toHaveText(String(before.wonThisMonth + 1))
  await expect(tile(page, 'Open pipeline').locator('.value')).toHaveText(usd(before.openValue - 12_345_00))
  await expect(panel(page, 'Recent activity').getByRole('listitem').first()).toContainText('Moved from Negotiation to Won')

  // Log a follow-up from the dashboard, on the deal.
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await dialog.getByRole('button', { name: 'Log activity' }).click()
  await expect(dialog.getByText('Choose a deal or a contact')).toBeVisible()
  await dialog.getByLabel('Log it on').click()
  await page.getByRole('combobox', { name: 'Search' }).fill('Big win')
  await page.keyboard.press('Enter')
  await dialog.getByLabel('Description').fill('Send the signed contract to finance')
  await dialog.getByLabel('Follow-up date (optional)').fill(isoDay(3))
  await dialog.getByRole('button', { name: 'Log activity' }).click()
  await expect(dialog).toBeHidden()

  const upcoming = page.getByRole('list', { name: 'Upcoming follow-ups' })
  const item = upcoming.getByRole('listitem').filter({ hasText: 'Send the signed contract to finance' })
  await expect(item).toContainText('on Big win')
  await item.getByRole('button', { name: 'Mark done: Send the signed contract to finance' }).click()
  await expect(item).toHaveCount(0)
})

test.describe('dashboard search (R54)', () => {
  test('groups results, highlights the match and works from the keyboard', async ({ page }) => {
    await page.goto('/')
    await expect(tile(page, 'Open pipeline')).toBeVisible()
    const box = page.getByRole('combobox', { name: 'Search deals, organizations and contacts' })

    await page.keyboard.press('/')
    await expect(box).toBeFocused()
    await page.keyboard.type('hal')
    const list = page.getByRole('listbox', { name: 'Search results' })
    await expect(list).toBeVisible()
    await expect(list.getByRole('group')).toHaveCount(3)
    await expect(list.getByRole('group', { name: 'Deals' }).getByRole('option')).toHaveCount(4)
    expect(await list.getByRole('group', { name: 'Organizations' }).getByRole('option').count()).toBeLessThanOrEqual(3)
    expect(await list.getByRole('group', { name: 'Contacts' }).getByRole('option').count()).toBeLessThanOrEqual(3)
    await expect(list.locator('mark').first()).toHaveText(/hal/i)
    await expect(list.getByRole('option', { name: /Halden Logistics/ }).first()).toContainText(/US\$/)

    // Arrows move the choice; Enter opens it.
    const options = list.getByRole('option')
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect(options.last()).toHaveAttribute('aria-selected', 'true')
    const lastName = (await options.last().locator('.n').textContent())!
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/contacts\/\d+$/)
    await expect(page.getByRole('heading', { name: lastName, level: 1 })).toBeVisible()
  })

  test('Escape closes the list; no match says so; deleted records never show', async ({ page }) => {
    await page.goto('/')
    const box = page.getByRole('combobox', { name: 'Search deals, organizations and contacts' })
    await box.fill('northwind')
    await expect(page.getByRole('listbox', { name: 'Search results' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(box).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('listbox', { name: 'Search results' })).toBeHidden()

    await box.fill('zzzz')
    await expect(page.getByText('Nothing matches “zzzz”.')).toBeVisible()

    // The sample data has a deleted contact, Jane Doe.
    await box.fill('Jane Doe')
    await expect(page.getByText('Nothing matches “Jane Doe”.')).toBeVisible()
  })
})
