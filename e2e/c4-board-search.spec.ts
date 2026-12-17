// R55: the board search filters cards by deal name, organization or main
// contact, ignoring case. Counts read "n of m", a note says how many show,
// empty columns say so, the totals still cover every deal, and a filtered
// card can still be moved.
import type { Page } from '@playwright/test'
import { api } from './api'
import { card, column, columnValue, drag, headerFigure, intoColumn } from './board'
import { expect, test } from './fixtures'

interface DealRow {
  name: string
  stage: string
  organization_name: string | null
  main_contact_name: string | null
}

const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search the board' })

async function setUp(request: Parameters<typeof api>[0]) {
  const a = api(request)
  const zebra = await a.organization({ name: 'Zebra Crossing Ltd' })
  const other = await a.organization({ name: 'Plain Org' })
  const person = await a.contact({ name: 'Ulla Zebrafield', organization_id: other.id })
  await a.deal({ name: 'Crossing lights', organization_id: zebra.id, stage: 'new', value_cents: 3_000_00 })
  await a.deal({ name: 'Signage refresh', organization_id: other.id, main_contact_id: person.id, stage: 'proposal' })
  await a.deal({ name: 'zebra print', organization_id: other.id, stage: 'won' })
  const deals = await a.get<DealRow[]>('/deals')
  const matches = (d: DealRow) => [d.name, d.organization_name, d.main_contact_name].some((t) => t?.toLowerCase().includes('zebra'))
  return { deals, matches }
}

test('search filters cards with "n of m" counts and keeps the totals (R55)', async ({ page, request }) => {
  const { deals, matches } = await setUp(request)
  await page.goto('/pipeline')
  await expect(card(page, 'Crossing lights')).toBeVisible()
  const before = {
    open: await headerFigure(page, 'open-pipeline'),
    expected: await headerFigure(page, 'expected-revenue'),
    values: await Promise.all(STAGES.map((s) => columnValue(page, s))),
  }

  // By organization, by main contact and by name, in any case.
  await search(page).fill('ZEBRA')
  for (const stage of STAGES) {
    const all = deals.filter((d) => d.stage === stage)
    const shown = all.filter(matches)
    await expect(column(page, stage).locator('.cnt')).toHaveText(`${shown.length} of ${all.length}`)
    if (shown.length === 0) await expect(column(page, stage).getByText('No matching deals')).toBeVisible()
  }
  await expect(page.getByText(`Showing ${deals.filter(matches).length} of ${deals.length} deals`)).toBeVisible()
  await expect(card(page, 'Crossing lights')).toBeVisible()
  await expect(card(page, 'Signage refresh')).toBeVisible()
  await expect(card(page, 'zebra print')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(deals.filter(matches).length)

  // Totals cover every deal, not only the ones shown.
  expect(await headerFigure(page, 'open-pipeline')).toBe(before.open)
  expect(await headerFigure(page, 'expected-revenue')).toBe(before.expected)
  expect(await Promise.all(STAGES.map((s) => columnValue(page, s)))).toEqual(before.values)

  await search(page).fill('')
  await expect(column(page, 'new').locator('.cnt')).toHaveText(String(deals.filter((d) => d.stage === 'new').length))
  await expect(page.getByText(/^Showing \d+ of/)).toHaveCount(0)
})

test('a filtered card can still be dragged, and the totals follow (R55, R34)', async ({ page, request }) => {
  const { deals } = await setUp(request)
  const negotiationCount = deals.filter((d) => d.stage === 'negotiation').length
  await page.goto('/pipeline')
  await expect(card(page, 'Crossing lights')).toBeVisible()
  const negotiationValue = await columnValue(page, 'negotiation')

  await search(page).fill('zebra')
  await expect(column(page, 'negotiation').getByText('No matching deals')).toBeVisible()
  await drag(page, card(page, 'Crossing lights'), await intoColumn(page, 'negotiation'))

  await expect(page.getByText('Moved Crossing lights from New to Negotiation')).toBeVisible()
  await expect(column(page, 'negotiation').getByRole('article', { name: /^Crossing lights,/ })).toBeVisible()
  await expect(column(page, 'negotiation').locator('.cnt')).toHaveText(`1 of ${negotiationCount + 1}`)
  expect(await columnValue(page, 'negotiation')).toBe(negotiationValue + 3_000_00)
  await expect(search(page)).toHaveValue('zebra')
})
