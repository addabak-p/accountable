// Each delete dialog says what will happen (R17–R21, spec 2.7), and then the
// record is gone from every screen. Records are made through the API so the
// dialog text is exact.
import type { Page } from '@playwright/test'
import { api, isoDay } from './api'
import { expect, test } from './fixtures'

// Opening a deleted record's old address gets a 404, which Chrome logs.
test.use({ expectedConsoleErrors: [/status of 404/] })

const dialog = (page: Page) => page.getByRole('dialog')
const consequences = (page: Page) => dialog(page).locator('.consequences li')

async function goneFromTable(page: Page, path: string, search: string, name: string) {
  await page.goto(path)
  await page.getByRole('searchbox').fill(search)
  await expect(page.locator('table.data tbody tr.row').filter({ hasText: name })).toHaveCount(0)
}

async function showsNoLongerExists(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: 'This record no longer exists' })).toBeVisible()
}

test('organization: its contacts and deals stay unlinked; a deal with no main contact goes (R18)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Testco' })
  const pat = await a.contact({ name: 'Pat Testco', organization_id: org.id })
  const kept = await a.deal({ name: 'Kept deal', organization_id: org.id, main_contact_id: pat.id })
  const doomed = await a.deal({ name: 'Doomed deal', organization_id: org.id })

  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Delete organization' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Delete Testco?' })).toBeVisible()
  await expect(consequences(page)).toHaveText([
    'Its 1 contact and 1 deal will stay, with no organization.',
    '1 deal with no main contact will be deleted: Doomed deal.',
  ])
  await dialog(page).getByRole('button', { name: 'Delete organization' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
  await expect(page.getByRole('status')).toContainText('Deleted Testco')

  await goneFromTable(page, '/organizations', 'testco', 'Testco')
  await goneFromTable(page, '/deals', 'doomed', 'Doomed deal')
  await showsNoLongerExists(page, `/organizations/${org.id}`)
  await showsNoLongerExists(page, `/deals/${doomed.id}`)

  // The contact and the other deal stay, with no organization.
  await page.goto(`/contacts/${pat.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Pat Testco' })).toBeVisible()
  await expect(page.getByText('No organization')).toBeVisible()
  await page.goto(`/deals/${kept.id}`)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('OrganizationNone')
})

test('contact with an organization: activities stay on its timeline, deals lose the contact (R19)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Keepers Ltd' })
  const kim = await a.contact({ name: 'Kim Keeper', organization_id: org.id })
  await a.activity({ contact_id: kim.id, description: 'First call with Kim' })
  await a.activity({ contact_id: kim.id, description: 'Sent Kim the brochure', type: 'email' })
  const deal = await a.deal({ name: 'Keeper upgrade', organization_id: org.id, main_contact_id: kim.id })

  await page.goto('/contacts')
  await page.getByRole('searchbox').fill('Kim Keeper')
  await page.getByRole('button', { name: 'Delete Kim Keeper' }).click()
  await expect(consequences(page)).toHaveText([
    "Their 2 activities will stay on Keepers Ltd's timeline.",
    'Their 1 deal will have no main contact.',
  ])
  await dialog(page).getByRole('button', { name: 'Delete contact' }).click()
  await expect(page.getByText('No contacts match “Kim Keeper”.')).toBeVisible()

  // The organization's timeline keeps them, marked with the contact's name (concern 2).
  await page.goto(`/organizations/${org.id}`)
  const timeline = page.getByRole('region', { name: 'Timeline' })
  await expect(timeline.getByRole('listitem').filter({ hasText: 'First call with Kim' })).toContainText('Kim Keeper, deleted')
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Sent Kim the brochure' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Contacts' })).not.toContainText('Kim Keeper')

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Main contactNone')
  await showsNoLongerExists(page, `/contacts/${kim.id}`)
})

test('organization: the kept activities of its deleted contacts go with it (R18)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Orphan Ltd' })
  const kim = await a.contact({ name: 'Kim Orphan', organization_id: org.id })
  await a.activity({ contact_id: kim.id, description: 'Ring Kim back', follow_up_date: isoDay(1) })
  expect((await request.delete(`/api/contacts/${kim.id}`)).status()).toBe(204)

  await page.goto('/')
  const followUp = page.getByRole('list', { name: 'Upcoming follow-ups' }).getByRole('listitem').filter({ hasText: 'Ring Kim back' })
  await expect(followUp).toContainText('on Orphan Ltd')

  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Delete organization' }).click()
  await expect(consequences(page)).toHaveText(['1 activity kept from its deleted contacts will be deleted too.'])
  await dialog(page).getByRole('button', { name: 'Delete organization' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Follow-ups' })).toBeVisible()
  await expect(followUp).toHaveCount(0)
})

test('contact without an organization: activities go, and their deals with no organization go (R19)', async ({ page, request }) => {
  const a = api(request)
  const solo = await a.contact({ name: 'Sol Solo' })
  await a.activity({ contact_id: solo.id, description: 'Met Sol at a fair' })
  const deal = await a.deal({ name: 'Solo retainer', main_contact_id: solo.id })

  await page.goto(`/contacts/${solo.id}`)
  await page.getByRole('button', { name: 'Delete contact' }).click()
  await expect(consequences(page)).toHaveText([
    'Their 1 activity will be deleted too.',
    '1 deal with no organization will be deleted: Solo retainer.',
  ])
  await dialog(page).getByRole('button', { name: 'Delete contact' }).click()
  await expect(page).toHaveURL(/\/contacts$/)
  await goneFromTable(page, '/deals', 'solo', 'Solo retainer')
  await showsNoLongerExists(page, `/deals/${deal.id}`)
})

test('deal: the dialog gives its activity count and says it is still open (R20)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Acme Test' })
  const deal = await a.deal({ name: 'Acme Rollout', organization_id: org.id, stage: 'proposal' })
  for (const text of ['Kickoff', 'Pricing call', 'Sent contract', 'Chased signature']) {
    await a.activity({ deal_id: deal.id, description: text })
  }

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Delete deal' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Delete Acme Rollout?' })).toBeVisible()
  await expect(consequences(page)).toHaveText(['It has 4 activities, which will be deleted too.', 'This deal is still open.'])
  await dialog(page).getByRole('button', { name: 'Delete deal' }).click()
  await expect(page).toHaveURL(/\/deals$/)

  // Gone from the table and the organization page, and its activities with it.
  await goneFromTable(page, '/deals', 'acme rollout', 'Acme Rollout')
  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('No deals with this organization.')
  await expect(page.getByRole('region', { name: 'Timeline' })).not.toContainText('Kickoff')
})

test('Cancel deletes nothing', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Delete Northwind Traders' }).click()
  await expect(consequences(page).first()).toContainText('will stay, with no organization.')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(page.getByText('25 organizations')).toBeVisible()
  // Focus goes back to the button that opened the dialog (R50).
  await expect(page.getByRole('button', { name: 'Delete Northwind Traders' })).toBeFocused()
})

test('activity: a short confirm, then it is gone from the timeline (R21)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Notes Inc' })
  const deal = await a.deal({ name: 'Notes deal', organization_id: org.id })
  await a.activity({ deal_id: deal.id, description: 'Remove me please' })

  await page.goto(`/deals/${deal.id}`)
  const item = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').filter({ hasText: 'Remove me please' })
  await item.getByRole('button', { name: 'Delete activity' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Delete this activity?' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Delete activity' }).click()
  await expect(item).toHaveCount(0)
})

test.describe('when the check of what else will be deleted fails', () => {
  test.use({ expectedConsoleErrors: [/status of 500/] })

  for (const kind of ['organization', 'contact', 'deal'] as const) {
    test(`${kind}: it can't be deleted until the check works (R17)`, async ({ page, request }) => {
      const a = api(request)
      const org = await a.organization({ name: 'Unchecked Co' })
      const target = kind === 'organization' ? org : await a[kind]({ name: 'Unchecked', organization_id: org.id })
      const path = `/${kind}s/${target.id}`
      await page.route('**/delete-check', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Something went wrong. Try again.' }) }),
      )
      await page.goto(path)
      await page.getByRole('button', { name: `Delete ${kind}` }).click()
      await expect(consequences(page)).toContainText(["Couldn't check what else would be deleted"])
      const confirm = dialog(page).getByRole('button', { name: `Delete ${kind}` })
      await expect(confirm).toBeDisabled()

      await page.unroute('**/delete-check')
      await dialog(page).getByRole('button', { name: 'Try again' }).click()
      await expect(confirm).toBeEnabled()
      await expect(dialog(page)).not.toContainText("Couldn't check")
      await expect(dialog(page).getByRole('button', { name: 'Try again' })).toHaveCount(0)
      await confirm.click()
      await expect(page).toHaveURL(new RegExp(`/${kind}s$`))
    })
  }
})
