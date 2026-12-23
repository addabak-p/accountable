// Criterion 5: log activities with follow-ups, see them with stage changes
// newest first, mark them done (R29–R31, R14, R15), and follow-ups stay on
// the dashboard until they're done (R44).
import type { Page } from '@playwright/test'
import { api, isoDay } from './api'
import { expect, test } from './fixtures'

const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' })
const dialog = (page: Page) => page.getByRole('dialog')

test('log an activity with a follow-up, mark it done, edit it (R31)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Timeline Co' })
  const deal = await a.deal({ name: 'Timeline deal', organization_id: org.id })

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page).getByText('Call', { exact: true }).click()
  await dialog(page).getByLabel('Description').fill('Agreed next steps with the buyer')
  await dialog(page).getByLabel('Follow-up date (optional)').fill(isoDay(2))
  await dialog(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(dialog(page)).toBeHidden()

  // Newest first: the new call is above the "Added at New" stage change.
  const items = timeline(page).getByRole('listitem')
  await expect(items.first()).toContainText('Agreed next steps with the buyer')
  await expect(items.first()).toContainText('Just now')
  await expect(items.first().locator('.follow')).toHaveClass(/upcoming/)
  await expect(items.last()).toContainText('Added at New')

  await items.first().getByRole('button', { name: 'Mark done' }).click()
  await expect(items.first().locator('.follow')).toHaveClass(/done/)
  await expect(items.first().getByRole('button', { name: 'Mark done' })).toHaveCount(0)

  await items.first().getByRole('button', { name: 'Edit activity' }).click()
  await dialog(page).getByLabel('Description').fill('Agreed next steps with the buyer and finance')
  await dialog(page).getByRole('button', { name: 'Save activity' }).click()
  await expect(items.first()).toContainText('Agreed next steps with the buyer and finance')
})

test('an overdue follow-up shows the Overdue badge', async ({ page, request }) => {
  const a = api(request)
  const contact = await a.contact({ name: 'Otto Overdue' })
  await a.activity({ contact_id: contact.id, description: 'Send the quote', follow_up_date: isoDay(-2), happened_at: `${isoDay(-5)}T10:00:00` })
  await page.goto(`/contacts/${contact.id}`)
  const item = timeline(page).getByRole('listitem').filter({ hasText: 'Send the quote' })
  await expect(item.locator('.badge.alert')).toHaveText('Overdue')
})

test('the stage control moves a deal; the timeline and history show it (R14, R30)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Stagey Ltd' })
  const deal = await a.deal({ name: 'Stagey deal', organization_id: org.id, stage: 'qualified' })

  await page.goto(`/deals/${deal.id}`)
  const stages = page.getByRole('group', { name: 'Stage' })
  await stages.getByRole('button', { name: 'Negotiation' }).click()
  await expect(stages.getByRole('button', { name: 'Negotiation' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status')).toContainText('Moved Stagey deal from Qualified to Negotiation')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Probability40%') // R11
  await expect(timeline(page).getByRole('listitem').first()).toContainText('Moved from Qualified to Negotiation')
  const history = page.getByRole('region', { name: 'Stage history' }).locator('tbody tr')
  await expect(history).toHaveCount(2)
  await expect(history.last().locator('td').nth(1)).toHaveText('Negotiation')

  // Into Won: the close date becomes today (R13).
  await stages.getByRole('button', { name: 'Won' }).click()
  await expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true')
  const today = new Date()
  const shown = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(`Close date${shown}`)
})

test('reopening from the stage control asks first; Cancel changes nothing and returns focus (R15, R50)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Reopen Ltd' })
  const deal = await a.deal({ name: 'Reopen deal', organization_id: org.id, stage: 'won' })

  await page.goto(`/deals/${deal.id}`)
  const stages = page.getByRole('group', { name: 'Stage' })
  await stages.getByRole('button', { name: 'Proposal' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Reopen Reopen deal?' })).toBeVisible()
  await expect(dialog(page)).toContainText('It will move from Won to Proposal, and its close date will be cleared.')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true')
  await expect(stages.getByRole('button', { name: 'Won' })).toBeFocused()

  // Confirm with a new expected close date.
  await stages.getByRole('button', { name: 'Proposal' }).click()
  await dialog(page).getByLabel('New expected close date (optional)').fill('2027-03-31')
  await dialog(page).getByRole('button', { name: 'Reopen deal' }).click()
  await expect(stages.getByRole('button', { name: 'Proposal' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Close dateMar 31, 2027')
  await expect(timeline(page).getByRole('listitem').first()).toContainText('Reopened: moved from Won to Proposal')
})

test("a deal's activities show on its main contact's timeline, labelled with the deal (R29, concern 13)", async ({ page, request }) => {
  const a = api(request)
  const contact = await a.contact({ name: 'Mona Main' })
  const deal = await a.deal({ name: 'Mona deal', main_contact_id: contact.id })
  await a.activity({ deal_id: deal.id, description: 'Logged on the deal' })

  await page.goto(`/contacts/${contact.id}`)
  const item = timeline(page).getByRole('listitem').filter({ hasText: 'Logged on the deal' })
  await expect(item.getByRole('link', { name: 'Mona deal' })).toHaveAttribute('href', `/deals/${deal.id}`)
})

test('a follow-up shows on the dashboard until it is marked done (R44, concern 3)', async ({ page, request }) => {
  const a = api(request)
  const person = await a.contact({ name: 'Follow Upton' })
  await a.activity({ contact_id: person.id, description: 'Chase the signed order', follow_up_date: isoDay(-2) })
  await a.activity({ contact_id: person.id, description: 'Book the kickoff', follow_up_date: isoDay(7) })
  await a.activity({ contact_id: person.id, description: 'Too far ahead', follow_up_date: isoDay(8) })

  await page.goto('/')
  // Scoped to the Follow-ups panel: Recent activity lists all three too.
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  const overdue = page.getByRole('list', { name: 'Overdue follow-ups' }).getByRole('listitem').filter({ hasText: 'Chase the signed order' })
  await expect(overdue).toContainText('Overdue')
  await expect(overdue.getByRole('link', { name: 'Follow Upton' })).toHaveAttribute('href', `/contacts/${person.id}`)
  // Upcoming runs from today to 7 days from now.
  await expect(page.getByRole('list', { name: 'Upcoming follow-ups' })).toContainText('Book the kickoff')
  await expect(followUps.getByText('Too far ahead')).toHaveCount(0)

  // Done on the contact's page: gone from the dashboard.
  await overdue.getByRole('link', { name: 'Follow Upton' }).click()
  await timeline(page).getByRole('listitem').filter({ hasText: 'Chase the signed order' }).getByRole('button', { name: 'Mark done' }).click()
  await expect(timeline(page).getByRole('listitem').filter({ hasText: 'Chase the signed order' }).locator('.follow')).toHaveClass(/done/)
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('list', { name: 'Upcoming follow-ups' })).toContainText('Book the kickoff')
  await expect(followUps.getByText('Chase the signed order')).toHaveCount(0)
})
