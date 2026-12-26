import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, json, renderWithApp, type Call } from '../../test-utils'
import { OrganizationForm } from './OrganizationForm'

afterEach(() => vi.unstubAllGlobals())

const NORTHWIND = {
  id: 3,
  name: 'Northwind Traders',
  website: null,
  industry: 'Retail',
  notes: null,
  created_at: '',
  updated_at: '',
}

function setup(answers: ((c: Call) => Response | undefined)[] = []) {
  const api = fakeApi(
    ...answers,
    (c) => (c.url.startsWith('/api/organizations/duplicates') ? json([]) : undefined),
    (c) =>
      c.method === 'POST' && c.url === '/api/organizations'
        ? json({ ...NORTHWIND, id: 50, ...(c.body as object) }, 201)
        : undefined,
  )
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  renderWithApp(<OrganizationForm open onOpenChange={onOpenChange} />)
  return { api, user, onOpenChange }
}

test('every field has a visible label (R48)', () => {
  setup()
  for (const label of ['Name', 'Website (optional)', 'Industry (optional)', 'Notes (optional)']) {
    expect(screen.getByLabelText(label)).toBeVisible()
  }
})

test('a missing name shows "Required" next to the field, linked to it, and nothing is sent (R8, R48)', async () => {
  const { api, user } = setup()
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  const name = screen.getByLabelText('Name')
  expect(name).toHaveAttribute('aria-invalid', 'true')
  expect(name).toHaveAccessibleDescription('Required')
  expect(api.writes()).toEqual([])
})

test('a bare domain gets https:// when the website field loses focus (S5)', async () => {
  const { user } = setup()
  const website = screen.getByLabelText('Website (optional)')
  await user.type(website, 'acme.com')
  await user.tab()
  expect(website).toHaveValue('https://acme.com')
})

test('pressing Enter in the website field adds https:// too, and saves (S5, R47)', async () => {
  const { api, user } = setup()
  await user.type(screen.getByLabelText('Name'), 'Acme')
  await user.type(screen.getByLabelText('Website (optional)'), 'acme.com{Enter}')
  await waitFor(() => expect(api.writes()).toHaveLength(1))
  expect(api.writes()[0]).toMatchObject({ body: { name: 'Acme', website: 'https://acme.com' } })
})

test('another scheme is refused with the same message as the API (S5)', async () => {
  const { api, user } = setup()
  await user.type(screen.getByLabelText('Name'), 'Acme')
  await user.type(screen.getByLabelText('Website (optional)'), 'javascript:alert(1)')
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  expect(screen.getByLabelText('Website (optional)')).toHaveAccessibleDescription(
    'Website must start with http:// or https://',
  )
  expect(api.writes()).toEqual([])
})

test('a duplicate name warns, with a link, and still saves (R10, concern 6)', async () => {
  const { api, user, onOpenChange } = setup([
    (c) => (c.url === '/api/organizations/duplicates?name=northwind+traders' ? json([NORTHWIND]) : undefined),
  ])
  const name = screen.getByLabelText('Name')
  await user.type(name, 'northwind traders')
  await user.tab()
  await waitFor(() =>
    expect(name).toHaveAccessibleDescription('An organization called Northwind Traders already exists.'),
  )
  expect(screen.getByRole('link', { name: 'Northwind Traders' })).toHaveAttribute('href', '/organizations/3')
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()).toEqual([
    {
      method: 'POST',
      url: '/api/organizations',
      body: { name: 'northwind traders', website: null, industry: null, notes: null },
    },
  ])
})

test("the API's field errors show next to their fields (R8)", async () => {
  const { user, onOpenChange } = setup([
    (c) =>
      c.method === 'POST'
        ? json({ error: 'Check the highlighted fields', fields: { industry: 'Use 200 characters or fewer' } }, 422)
        : undefined,
  ])
  await user.type(screen.getByLabelText('Name'), 'Acme')
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  await waitFor(() =>
    expect(screen.getByLabelText('Industry (optional)')).toHaveAccessibleDescription('Use 200 characters or fewer'),
  )
  expect(onOpenChange).not.toHaveBeenCalledWith(false)
})

const DUPLICATE = (c: Call) =>
  c.url === '/api/organizations/duplicates?name=northwind+traders' ? json([NORTHWIND]) : undefined
const WARNING = 'An organization called Northwind Traders already exists.'

test.each(['Enter', 'click'])(
  'saving straight from the name field (%s) stops once to show the duplicate warning (R10)',
  async (how) => {
    const { api, user, onOpenChange } = setup([DUPLICATE])
    const name = screen.getByLabelText('Name')
    await user.type(name, 'northwind traders')
    if (how === 'Enter') await user.keyboard('{Enter}')
    else await user.click(screen.getByRole('button', { name: 'Add organization' }))
    const again = await screen.findByRole('button', { name: 'Save anyway' })
    expect(name).toHaveAccessibleDescription(WARNING)
    expect(name).toHaveFocus()
    expect(api.writes()).toEqual([])
    expect(onOpenChange).not.toHaveBeenCalled()

    if (how === 'Enter') await user.keyboard('{Enter}')
    else await user.click(again)
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(api.writes()).toHaveLength(1)
  },
)

test('changing the name after the warning clears it, and the new name is checked again (R10)', async () => {
  const { api, user, onOpenChange } = setup([DUPLICATE])
  const name = screen.getByLabelText('Name')
  await user.type(name, 'northwind traders{Enter}')
  await screen.findByRole('button', { name: 'Save anyway' })
  await user.type(name, ' 2')
  expect(name).not.toHaveAccessibleDescription(WARNING)
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.calls.map((c) => c.url)).toContain('/api/organizations/duplicates?name=northwind+traders+2')
  expect(api.writes()).toHaveLength(1)
})

test('a failed duplicate check does not block saving (R10)', async () => {
  const { api, user, onOpenChange } = setup([
    (c) => (c.url.includes('/duplicates') ? json({ error: 'Down' }, 500) : undefined),
  ])
  await user.type(screen.getByLabelText('Name'), 'Acme{Enter}')
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()).toHaveLength(1)
})
