// Criterion 2: add, find, sort, edit and delete records in each table, and
// everything is still there after a refresh and a restart (R2, R23–R27).
import type { Page } from '@playwright/test'
import { api, isoDay, startFreshServer } from './api'
import { expect, resetDatabase, test } from './fixtures'

const rows = (page: Page) => page.locator('table.data tbody tr.row')
const row = (page: Page, name: string) => rows(page).filter({ has: page.getByRole('link', { name, exact: true }) })
const dialog = (page: Page) => page.getByRole('dialog')

test('organizations: add, find, sort, edit and delete (R23)', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Zephyr Studios')
  await dialog(page).getByLabel('Website (optional)').fill('zephyr.example')
  await dialog(page).getByLabel('Industry (optional)').fill('Design')
  await dialog(page).getByLabel('Website (optional)').blur()
  await expect(dialog(page).getByLabel('Website (optional)')).toHaveValue('https://zephyr.example') // S5
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(page.getByRole('status')).toContainText('Added Zephyr Studios')
  await expect(page.getByText('26 organizations')).toBeVisible()

  // Find it, in any case.
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('zephyr')
  await expect(rows(page)).toHaveCount(1)
  await expect(row(page, 'Zephyr Studios')).toContainText('Design')
  await expect(row(page, 'Zephyr Studios').getByRole('link', { name: 'zephyr.example' })).toHaveAttribute('href', 'https://zephyr.example/')
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('')

  // Sort by name, Z first: it is now the first row.
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(rows(page).first()).toContainText('Zephyr Studios')

  // Edit from the row.
  await row(page, 'Zephyr Studios').hover()
  await page.getByRole('button', { name: 'Edit Zephyr Studios' }).click()
  await dialog(page).getByLabel('Name').fill('Zephyr Design Studios')
  await dialog(page).getByRole('button', { name: 'Save organization' }).click()
  await expect(row(page, 'Zephyr Design Studios')).toBeVisible()

  // Delete from the row.
  await page.getByRole('button', { name: 'Delete Zephyr Design Studios' }).click()
  await expect(dialog(page)).toContainText('Delete Zephyr Design Studios?')
  await expect(dialog(page)).toContainText('It has no contacts or deals.')
  await dialog(page).getByRole('button', { name: 'Delete organization' }).click()
  await expect(row(page, 'Zephyr Design Studios')).toHaveCount(0)
  await expect(page.getByText('25 organizations')).toBeVisible()
})

test('contacts: add with an organization, find, edit, delete', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  await dialog(page).getByLabel('Name', { exact: true }).fill('Petra Lindqvist')
  await dialog(page).getByLabel('Organization (optional)').click()
  await page.getByRole('combobox', { name: 'Search' }).fill('halden')
  await page.keyboard.press('Enter')
  await dialog(page).getByLabel('Email (optional)').fill('petra@halden.example')
  await dialog(page).getByLabel('Job title (optional)').fill('Buyer')
  await dialog(page).getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog(page)).toBeHidden()

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('PETRA@')
  await expect(rows(page)).toHaveCount(1)
  await expect(row(page, 'Petra Lindqvist')).toContainText('Halden Logistics')
  await expect(row(page, 'Petra Lindqvist')).toContainText('Lead')

  await page.getByRole('button', { name: 'Edit Petra Lindqvist' }).click()
  await dialog(page).getByLabel('Status').selectOption('customer')
  await dialog(page).getByRole('button', { name: 'Save contact' }).click()
  await expect(row(page, 'Petra Lindqvist')).toContainText('Customer')

  await page.getByRole('button', { name: 'Delete Petra Lindqvist' }).click()
  await expect(dialog(page)).toContainText('They have no activities or deals.')
  await dialog(page).getByRole('button', { name: 'Delete contact' }).click()
  await expect(page.getByText('No contacts match “PETRA@”.')).toBeVisible()
})

test('deals: R9 message, add, Late badge, sort by value, edit, delete (R9, R26)', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  await dialog(page).getByLabel('Name').fill('Harbour signage')
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page).getByText('Choose an organization or a main contact')).toBeVisible()

  await dialog(page).getByLabel('Organization').click()
  await page.getByRole('combobox', { name: 'Search' }).fill('Bluefin')
  await page.keyboard.press('Enter')
  await dialog(page).getByLabel('Stage').selectOption('proposal')
  await dialog(page).getByLabel('Value (US$)').fill('999999')
  await dialog(page).getByLabel('Close date (optional)').fill(isoDay(-3))
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page)).toBeHidden()

  await page.getByRole('searchbox', { name: 'Search deals' }).fill('harbour')
  const added = row(page, 'Harbour signage')
  await expect(added).toContainText('Bluefin Marine')
  await expect(added).toContainText('None') // no main contact (R27)
  await expect(added).toContainText('Proposal')
  await expect(added).toContainText('US$999,999')
  await expect(added).toContainText('20%') // Proposal's usual probability (R11)
  await expect(added).toContainText('US$199,999.80')
  await expect(added.locator('.badge.alert')).toHaveText('Late') // R26

  // The biggest deal comes last when sorting by value, first when reversed.
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('')
  await page.getByRole('button', { name: 'Value' }).click()
  await page.getByRole('button', { name: 'Value' }).click()
  await expect(rows(page).first()).toContainText('Harbour signage')

  await page.getByRole('button', { name: 'Edit Harbour signage' }).click()
  await dialog(page).getByLabel('Close date (optional)').fill(isoDay(30))
  await dialog(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(row(page, 'Harbour signage').locator('.badge.alert')).toHaveCount(0)

  await page.getByRole('button', { name: 'Delete Harbour signage' }).click()
  await expect(dialog(page)).toContainText('It has no activities.')
  await expect(dialog(page)).toContainText('This deal is still open.')
  await dialog(page).getByRole('button', { name: 'Delete deal' }).click()
  await expect(row(page, 'Harbour signage')).toHaveCount(0)
})

test('a duplicate name or email warns with a link, and saving is still allowed (R10)', async ({ page, request }) => {
  await api(request).contact({ name: 'Rita Moss', email: 'rita@moss.example' })

  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('  northwind TRADERS ')
  await dialog(page).getByLabel('Industry (optional)').focus()
  const warning = dialog(page).locator('.warning')
  await expect(warning).toHaveText('An organization called Northwind Traders already exists.')
  await expect(warning.getByRole('link', { name: 'Northwind Traders' })).toHaveAttribute('href', /\/organizations\/\d+$/)
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(page.getByText('26 organizations')).toBeVisible()

  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  await dialog(page).getByLabel('Name', { exact: true }).fill('R. Moss')
  await dialog(page).getByLabel('Email (optional)').fill('RITA@moss.example')
  await dialog(page).getByLabel('Phone (optional)').focus()
  await expect(dialog(page).locator('.warning')).toHaveText('Rita Moss already has this email.')
  await dialog(page).getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog(page)).toBeHidden()
})

test('a duplicate name typed and saved straight away still warns first (R10)', async ({ page }) => {
  await page.goto('/organizations')
  for (const how of ['Enter', 'click']) {
    await page.getByRole('button', { name: 'Add organization' }).click()
    const name = dialog(page).getByLabel('Name')
    await name.fill('northwind traders')
    if (how === 'Enter') await name.press('Enter')
    else await dialog(page).getByRole('button', { name: 'Add organization' }).click()
    await expect(dialog(page).locator('.warning')).toHaveText('An organization called Northwind Traders already exists.')
    await expect(name).toBeFocused()
    await expect(page.getByText('25 organizations')).toBeVisible()
    if (how === 'Enter') await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    else await dialog(page).getByRole('button', { name: 'Save anyway' }).click()
    await expect(dialog(page)).toBeHidden()
  }
  await expect(page.getByText('26 organizations')).toBeVisible()
})

test('winning a deal in the form with its close date cleared gives it today, and the typed probability is kept (R11, R13)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Form Co' })
  const deal = await a.deal({ name: 'Form deal', organization_id: org.id, stage: 'proposal', probability: 35, close_date: isoDay(30) })
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit deal' }).click()
  await dialog(page).getByLabel('Stage').selectOption('negotiation')
  await dialog(page).getByLabel('Probability (%)').fill('35')
  await dialog(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(dialog(page)).toBeHidden()
  expect(await a.get(`/deals/${deal.id}`)).toMatchObject({ stage: 'negotiation', probability: 35 })

  await page.getByRole('button', { name: 'Edit deal' }).click()
  await dialog(page).getByLabel('Close date (optional)').fill('')
  await dialog(page).getByLabel('Stage').selectOption('won')
  await dialog(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(dialog(page)).toBeHidden()
  expect(await a.get(`/deals/${deal.id}`)).toMatchObject({ stage: 'won', probability: 100, close_date: isoDay(0) })
})

test('changes are saved to disk: still there after a refresh and in a freshly started server (R2)', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Persistent Labs')
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(dialog(page)).toBeHidden()

  await page.reload()
  await expect(row(page, 'Persistent Labs')).toBeVisible()

  const fresh = await startFreshServer()
  try {
    const names = ((await (await fetch(`${fresh.url}/api/organizations`)).json()) as { name: string }[]).map((o) => o.name)
    expect(names).toContain('Persistent Labs')
  } finally {
    fresh.stop()
  }
})

test('resetting puts the sample data back (R3)', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Temporary Co')
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(page.getByText('26 organizations')).toBeVisible()

  resetDatabase()
  await page.reload()
  await expect(page.getByText('25 organizations')).toBeVisible()
  await expect(row(page, 'Temporary Co')).toHaveCount(0)
})

// The link in a duplicate warning goes to a record of the same kind, so the
// page only changes its record. The form must not stay open and save the first
// record's text onto the second. The second is opened first: a record already
// in the cache is what let the form survive.
for (const { kind, path, field, value, extra } of [
  { kind: 'organization', path: '/organizations', field: 'Name', value: 'Second One', extra: { notes: 'Second notes' } },
  { kind: 'contact', path: '/contacts', field: 'Email (optional)', value: 'second@example.com', extra: { email: 'second@example.com' } },
] as const) {
  test(`${kind}: following a duplicate warning's link closes the form and changes neither record (R10)`, async ({ page, request }) => {
    const a = api(request)
    const first = await a[kind]({ name: 'First One' })
    const second = await a[kind]({ name: 'Second One', ...extra })
    const before = await a.get(`${path}/${second.id}`)

    const find = () => page.getByRole('searchbox').fill('One') // A long table draws only the rows on screen.
    await page.goto(path)
    await find()
    await row(page, 'Second One').getByRole('link', { name: 'Second One' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Second One' })).toBeVisible()
    await page.goBack()
    await find()
    await row(page, 'First One').getByRole('link', { name: 'First One' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'First One' })).toBeVisible()

    await page.getByRole('button', { name: `Edit ${kind}` }).click()
    await dialog(page).getByLabel(field).fill(value)
    await dialog(page).getByLabel(field).press('Tab')
    await dialog(page).getByRole('link', { name: 'Second One' }).click()
    await expect(page).toHaveURL(new RegExp(`${path}/${second.id}$`))
    await expect(page.getByRole('heading', { level: 1, name: 'Second One' })).toBeVisible()
    await expect(dialog(page)).toHaveCount(0)

    // Editing now starts from the second record's own values.
    await page.getByRole('button', { name: `Edit ${kind}` }).click()
    await expect(dialog(page).getByLabel('Name')).toHaveValue('Second One')
    expect(await a.get(`${path}/${second.id}`)).toEqual(before)
    expect((await a.get<{ name: string }>(`${path}/${first.id}`)).name).toBe('First One')
  })
}

test.describe('when the server stops answering', () => {
  test.use({ expectedConsoleErrors: [/status of 502/] })

  test('a failed save on a record page keeps the form and what was typed (spec 2.5)', async ({ page, request }) => {
    const org = await api(request).organization({ name: 'Keep My Text' })
    await page.goto(`/organizations/${org.id}`)
    await page.getByRole('button', { name: 'Edit organization' }).click()
    await dialog(page).getByLabel('Notes (optional)').fill('A long note')

    await page.route(/\/api\//, (route) => route.fulfill({ status: 502, body: '' }))
    await dialog(page).getByRole('button', { name: 'Save organization' }).click()
    await expect(page.getByText("Can't reach the Accountable server", { exact: false })).toBeVisible()
    // The refresh after the save fails too, after its one retry.
    await expect(page.getByText("Couldn't refresh this page", { exact: false })).toBeVisible()
    await expect(dialog(page).getByLabel('Notes (optional)')).toHaveValue('A long note')

    await page.unroute(/\/api\//)
    await dialog(page).getByRole('button', { name: 'Save organization' }).click()
    await expect(dialog(page)).toBeHidden()
    expect((await api(request).get<{ notes: string }>(`/organizations/${org.id}`)).notes).toBe('A long note')
  })
})
