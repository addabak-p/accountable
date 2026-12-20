// Criterion 4 with a real mouse (R32–R34, R36–R38, R15 on drop): press,
// move in steps, release; then check the stage, probability and place after
// a refresh, and the totals.
import { api, isoDay } from './api'
import { aboveCard, card, cardNames, column, columnValue, drag, headerFigure, intoColumn } from './board'
import { expect, test } from './fixtures'

interface DealRow {
  id: number
  name: string
  stage: string
  probability: number
  close_date: string | null
  late: boolean
}

test('six columns in order, each with its count and totals (R32, R36)', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible()
  const names = await page.locator('section.col h2').allTextContents()
  expect(names).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
  await expect(page.getByRole('button', { name: 'Add deal' })).toHaveCount(1)
  await expect(column(page, 'new').locator('.cnt')).toHaveText(/^\d+$/)
  await expect(page.getByTestId('open-pipeline')).toHaveText(/^US\$[\d,]+$/)
})

test('drag a card to another column with real mouse steps (R34, R36)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Drag Co' })
  await a.deal({ name: 'Qualified two', organization_id: org.id, stage: 'qualified', value_cents: 1_000_00 })
  await a.deal({ name: 'Qualified one', organization_id: org.id, stage: 'qualified', value_cents: 1_000_00 })
  const moving = await a.deal({ name: 'Moving deal', organization_id: org.id, stage: 'new', value_cents: 20_000_00 })

  await page.goto('/pipeline')
  await expect(card(page, 'Moving deal')).toBeVisible()
  const before = {
    newValue: await columnValue(page, 'new'),
    qualifiedValue: await columnValue(page, 'qualified'),
    open: await headerFigure(page, 'open-pipeline'),
    expected: await headerFigure(page, 'expected-revenue'),
    newCount: Number(await column(page, 'new').locator('.cnt').textContent()),
  }

  await drag(page, card(page, 'Moving deal'), await aboveCard(card(page, 'Qualified two')), async () => {
    // While dragging: the card fades in place, the column is outlined, a line marks the drop point.
    await expect(card(page, 'Moving deal')).toHaveClass(/dragging/)
    await expect(column(page, 'qualified')).toHaveClass(/over/)
    await expect(column(page, 'qualified').locator('.drop-line')).toBeVisible()
  })

  await expect(page.getByText('Moved Moving deal from New to Qualified')).toBeVisible()
  await expect(column(page, 'qualified').getByRole('article', { name: /^Moving deal,/ })).toBeFocused()
  expect((await cardNames(page, 'qualified')).slice(0, 3)).toEqual(['Qualified one', 'Moving deal', 'Qualified two'])

  // Totals follow the move at once; the probability went from 5% to 10% (R11).
  await expect(column(page, 'new').locator('.cnt')).toHaveText(String(before.newCount - 1))
  expect(await columnValue(page, 'new')).toBe(before.newValue - 20_000_00)
  expect(await columnValue(page, 'qualified')).toBe(before.qualifiedValue + 20_000_00)
  expect(await headerFigure(page, 'open-pipeline')).toBe(before.open)
  expect(await headerFigure(page, 'expected-revenue')).toBe(before.expected + 1_000_00)

  // Saved: the same place after a refresh.
  await page.reload()
  await expect(card(page, 'Moving deal')).toBeVisible()
  expect((await cardNames(page, 'qualified')).slice(0, 3)).toEqual(['Qualified one', 'Moving deal', 'Qualified two'])
  const saved = await a.get<DealRow>(`/deals/${moving.id}`)
  expect(saved).toMatchObject({ stage: 'qualified', probability: 10 })
})

test('drag within a column changes only the place (R34, R14)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Order Co' })
  await a.deal({ name: 'Third card', organization_id: org.id, stage: 'negotiation' })
  await a.deal({ name: 'Second card', organization_id: org.id, stage: 'negotiation' })
  await a.deal({ name: 'First card', organization_id: org.id, stage: 'negotiation' })
  const third = await a.idOf('deals', 'Third card')

  await page.goto('/pipeline')
  expect((await cardNames(page, 'negotiation')).slice(0, 3)).toEqual(['First card', 'Second card', 'Third card'])
  await drag(page, card(page, 'Third card'), await aboveCard(card(page, 'First card')))

  await expect(page.getByText('Moved Third card within Negotiation')).toBeVisible()
  expect((await cardNames(page, 'negotiation')).slice(0, 3)).toEqual(['Third card', 'First card', 'Second card'])
  await page.reload()
  await expect(card(page, 'Third card')).toBeVisible()
  expect((await cardNames(page, 'negotiation')).slice(0, 3)).toEqual(['Third card', 'First card', 'Second card'])
  // Not a stage change: still only the "Added" row.
  expect(await a.get<unknown[]>(`/deals/${third}/history`)).toHaveLength(1)
})

test('dropping a Won card on an open column asks first (R15)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Reopen Co' })
  const won = await a.deal({ name: 'Won back', organization_id: org.id, stage: 'won', value_cents: 5_000_00 })

  await page.goto('/pipeline')
  await drag(page, card(page, 'Won back'), await intoColumn(page, 'proposal'))
  const dialog = page.getByRole('dialog', { name: 'Reopen Won back?' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('It will move from Won to Proposal')

  // Cancel: the card stays in Won and gets focus back.
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(column(page, 'won').getByRole('article', { name: /^Won back,/ })).toBeFocused()
  expect((await a.get<DealRow>(`/deals/${won.id}`)).stage).toBe('won')

  await drag(page, card(page, 'Won back'), await intoColumn(page, 'proposal'))
  await dialog.getByLabel('New expected close date (optional)').fill(isoDay(30))
  await dialog.getByRole('button', { name: 'Reopen deal' }).click()
  await expect(page.getByText('Reopened Won back from Won to Proposal')).toBeVisible()
  const reopened = column(page, 'proposal').getByRole('article', { name: /^Won back,/ })
  await expect(reopened).toBeVisible()
  await expect(reopened).not.toContainText('No close date')
  expect(await a.get<DealRow>(`/deals/${won.id}`)).toMatchObject({ stage: 'proposal', probability: 20, close_date: isoDay(30) })
})

test('late cards are marked, and Add deal puts the new card at the top of its stage (R33, R37)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Board Co' })
  await a.deal({ name: 'Overdue deal', organization_id: org.id, stage: 'proposal', close_date: isoDay(-3) })
  await a.deal({ name: 'Undated deal', organization_id: org.id, stage: 'proposal' })
  const lateCount = (await a.get<DealRow[]>('/deals')).filter((d) => d.late).length

  await page.goto('/pipeline')
  await expect(card(page, 'Overdue deal').getByText('Late', { exact: true })).toBeVisible()
  await expect(card(page, 'Undated deal')).toContainText('No close date')
  await expect(card(page, 'Undated deal').getByText('Late', { exact: true })).toHaveCount(0)
  await expect(page.locator('.chip')).toHaveText(`Late${lateCount} deals past their close date`)

  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Board new deal')
  await dialog.getByLabel('Organization').click()
  await page.getByRole('combobox', { name: 'Search' }).fill('Board Co')
  await page.keyboard.press('Enter')
  await expect(dialog.getByLabel('Stage')).toHaveValue('new')
  await dialog.getByLabel('Stage').selectOption('negotiation')
  await dialog.getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog).toBeHidden()

  expect((await cardNames(page, 'negotiation'))[0]).toBe('Board new deal')
  await expect(card(page, 'Board new deal')).toBeInViewport()
  // R50: the dialog gives focus back to the button that opened it.
  await expect(page.getByRole('button', { name: 'Add deal' })).toBeFocused()
})

test('clicking a card opens the deal page (R38)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Click Co' })
  const deal = await a.deal({ name: 'Clickable deal', organization_id: org.id })
  await page.goto('/pipeline')
  await card(page, 'Clickable deal').click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
  await expect(page.getByRole('heading', { name: 'Clickable deal', level: 1 })).toBeVisible()
})

test.describe('when saving fails', () => {
  test.use({ expectedConsoleErrors: [/status of 500/] })

  test('the card goes back and an error shows (R34)', async ({ page, request }) => {
    const a = api(request)
    const org = await a.organization({ name: 'Rollback Co' })
    const deal = await a.deal({ name: 'Rollback deal', organization_id: org.id })

    await page.route('**/api/deals/*/move', async (route) => {
      await new Promise((r) => setTimeout(r, 800))
      await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'The move could not be saved.' }) })
    })
    await page.goto('/pipeline')
    await drag(page, card(page, 'Rollback deal'), await intoColumn(page, 'qualified'))

    // It shows at once…
    await expect(column(page, 'qualified').getByRole('article', { name: /^Rollback deal,/ })).toBeVisible()
    // …and goes back when the save fails.
    await expect(page.getByText('The move could not be saved.')).toBeVisible()
    await expect(column(page, 'new').getByRole('article', { name: /^Rollback deal,/ })).toBeVisible()
    await expect(column(page, 'qualified').getByRole('article', { name: /^Rollback deal,/ })).toHaveCount(0)
    expect((await a.get<DealRow>(`/deals/${deal.id}`)).stage).toBe('new')
  })
})

test('a board left open in another tab catches up when you come back to it (R12, R36)', async ({ page, context, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Two Tabs Co' })
  const deal = await a.deal({ name: 'Tab late deal', organization_id: org.id, stage: 'proposal', close_date: isoDay(-5) })
  const lateCount = (await a.get<DealRow[]>('/deals')).filter((d) => d.late).length

  // Playwright keeps every tab "visible", so play the events a real tab switch fires.
  const tabSwitch = (state: 'hidden' | 'visible') =>
    page.evaluate((s) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s })
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => s === 'hidden' })
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
    }, state)

  await page.goto('/pipeline')
  await expect(page.locator('.chip')).toHaveText(`Late${lateCount} deals past their close date`)
  await tabSwitch('hidden')

  // In a second tab, move the close date into the future.
  const other = await context.newPage()
  await other.goto(`/deals/${deal.id}`)
  await other.getByRole('button', { name: 'Edit deal' }).click()
  await other.getByRole('dialog').getByLabel('Close date (optional)').fill(isoDay(30))
  await other.getByRole('dialog').getByRole('button', { name: /Save/ }).click()
  await expect(other.getByRole('dialog')).toBeHidden()
  await other.close()

  await page.bringToFront()
  await tabSwitch('visible')
  await expect(page.locator('.chip')).toHaveText(`Late${lateCount - 1} deals past their close date`)
  await expect(card(page, 'Tab late deal').getByText('Late', { exact: true })).toHaveCount(0)
})
