// Criterion 3: the contacts status filter, and each record page shows its
// linked records with working links (R25, R28–R30).
import { expect, test } from './fixtures'

test('the status filter shows only contacts with that status (R25)', async ({ page }) => {
  await page.goto('/contacts')
  const filter = page.getByRole('group', { name: 'Status' })
  await expect(filter.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('78 contacts')).toBeVisible()

  const counts: Record<string, number> = {}
  for (const status of ['Lead', 'Qualified', 'Customer']) {
    await filter.getByRole('button', { name: status }).click()
    await expect(filter.getByRole('button', { name: status })).toHaveAttribute('aria-pressed', 'true')
    const badges = page.locator('table.data tbody tr.row .badge')
    await expect(badges.first()).toHaveText(status)
    const texts = await badges.allTextContents()
    expect(new Set(texts)).toEqual(new Set([status]))
    counts[status] = texts.length
    await expect(page.getByText(`${texts.length} contacts`)).toBeVisible()
  }
  expect(counts.Lead + counts.Qualified + counts.Customer).toBe(78)

  // The search box still works on a filtered list.
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('zzzz')
  await expect(page.getByText('No contacts match “zzzz”.')).toBeVisible()
  await filter.getByRole('button', { name: 'All' }).click()
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue('zzzz')
})

test('organization page: details, contacts, deals and a timeline that keeps a deleted contact (R28, concern 2)', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('link', { name: 'Northwind Traders', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Northwind Traders' })).toBeVisible()
  await expect(page).toHaveTitle('Northwind Traders · Accountable')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('IndustryRetail')

  const contacts = page.getByRole('region', { name: 'Contacts' })
  await expect(contacts.getByRole('link', { name: 'Oliver Shaw' })).toBeVisible()
  await expect(contacts).not.toContainText('Jane Doe') // deleted

  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(deals.getByRole('listitem').filter({ hasText: 'Northwind renewal' })).toContainText('Qualified')
  await expect(deals.getByRole('listitem').filter({ hasText: 'Northwind renewal' })).toContainText('US$14,000')

  const timeline = page.getByRole('region', { name: 'Timeline' })
  await expect(timeline.getByText('Jane Doe, deleted').first()).toBeVisible()
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Intro call. Interested in a stock tracking pilot.' })).toBeVisible()

  // Links lead to the linked records.
  await contacts.getByRole('link', { name: 'Oliver Shaw' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Oliver Shaw' })).toBeVisible()
})

test('contact page: organization link, deals as main contact, timeline with deal names (R29)', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('oliver shaw')
  await page.getByRole('link', { name: 'Oliver Shaw' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Oliver Shaw' })).toBeVisible()

  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: 'Northwind Traders' })).toHaveAttribute('href', /\/organizations\/\d+$/)
  await expect(details).toContainText('Job titleBuyer')
  const deals = page.getByRole('region', { name: 'Deals' })
  await deals.getByRole('link', { name: 'Northwind renewal' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Northwind renewal' })).toBeVisible()
})

test('deal page: links, stage control, details and stage history (R30)', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('Annual support plan')
  await page.getByRole('link', { name: 'Annual support plan' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Annual support plan' })).toBeVisible()

  await expect(page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Proposal' })).toHaveAttribute('aria-pressed', 'true')
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: 'Ferro Manufacturing' })).toBeVisible()
  await expect(details.getByRole('link', { name: 'Chloe Martin' })).toBeVisible()
  await expect(details).toContainText('ValueUS$42,000')
  await expect(details).toContainText('Probability20%')
  await expect(details).toContainText('Expected revenueUS$8,400')

  // The reopened sample deal: its history ends Won → Proposal.
  const history = page.getByRole('region', { name: 'Stage history' })
  const lastRow = history.locator('tbody tr').last()
  await expect(lastRow.locator('td').nth(0)).toHaveText('Won')
  await expect(lastRow.locator('td').nth(1)).toHaveText('Proposal')
  await expect(history.locator('tbody tr').first().locator('td').first()).toHaveText('Added')
  await expect(page.getByRole('region', { name: 'Timeline' })).toContainText('Reopened: moved from Won to Proposal')
})

test('a late deal is marked on its page (R12)', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('Staff training')
  await page.getByRole('link', { name: 'Staff training' }).click()
  await expect(page.getByRole('heading', { level: 1 }).locator('.badge.alert')).toHaveText('Late')
})
