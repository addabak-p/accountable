import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, get, json, renderWithApp } from '../../test-utils'
import { ContactForm } from './ContactForm'

afterEach(() => vi.unstubAllGlobals())

const ORGS = [
  {
    id: 3,
    name: 'Northwind Traders',
    website: null,
    industry: 'Retail',
    notes: null,
    contact_count: 2,
    open_deal_count: 1,
    created_at: '',
    updated_at: '',
  },
]
const JANE = {
  id: 8,
  name: 'Jane Smith',
  email: 'jane@northwind.example',
  phone: null,
  job_title: null,
  status: 'lead',
  organization_id: 3,
  organization_name: 'Northwind Traders',
  created_at: '',
  updated_at: '',
}

function setup() {
  const api = fakeApi(
    get('/organizations', ORGS),
    (c) => (c.url === '/api/contacts/duplicates?email=JANE%40northwind.example' ? json([JANE]) : undefined),
    (c) => (c.url.startsWith('/api/contacts/duplicates') ? json([]) : undefined),
    (c) =>
      c.method === 'POST' && c.url === '/api/contacts'
        ? json({ ...JANE, id: 60, ...(c.body as object) }, 201)
        : undefined,
  )
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  renderWithApp(<ContactForm open onOpenChange={onOpenChange} />)
  return { api, user, onOpenChange }
}

test('every field has a visible label (R48)', () => {
  setup()
  for (const label of [
    'Name',
    'Organization (optional)',
    'Email (optional)',
    'Phone (optional)',
    'Job title (optional)',
    'Status',
  ]) {
    expect(screen.getByLabelText(label)).toBeVisible()
  }
  expect(screen.getByLabelText('Status')).toHaveValue('lead')
})

test('an email that does not look like one is refused next to the field (R8)', async () => {
  const { api, user } = setup()
  await user.type(screen.getByLabelText('Name'), 'Sam')
  await user.type(screen.getByLabelText('Email (optional)'), 'sam at example')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(screen.getByLabelText('Email (optional)')).toHaveAccessibleDescription(
    'Enter an email address such as jane@example.com',
  )
  expect(api.writes()).toEqual([])
})

test("a duplicate email warns with the other contact's name and a link, and still saves (R10)", async () => {
  const { api, user, onOpenChange } = setup()
  await user.type(screen.getByLabelText('Name'), 'J. Smith')
  const email = screen.getByLabelText('Email (optional)')
  await user.type(email, 'JANE@northwind.example')
  await user.tab()
  await waitFor(() => expect(email).toHaveAccessibleDescription('Jane Smith already has this email.'))
  expect(screen.getByRole('link', { name: 'Jane Smith' })).toHaveAttribute('href', '/contacts/8')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0].body).toMatchObject({
    name: 'J. Smith',
    email: 'JANE@northwind.example',
    organization_id: null,
    status: 'lead',
  })
})

test('the organization can be chosen with the keyboard and is sent', async () => {
  const { api, user, onOpenChange } = setup()
  await user.type(screen.getByLabelText('Name'), 'Sam')
  await user.click(screen.getByLabelText('Organization (optional)'))
  await user.keyboard('north{Enter}')
  expect(screen.getByLabelText('Organization (optional)')).toHaveTextContent('Northwind Traders')
  await user.selectOptions(screen.getByLabelText('Status'), 'customer')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0].body).toMatchObject({
    organization_id: 3,
    status: 'customer',
    email: null,
    phone: null,
    job_title: null,
  })
})

test('pressing Enter in the email field stops once to show the duplicate warning (R10)', async () => {
  const { api, user, onOpenChange } = setup()
  await user.type(screen.getByLabelText('Name'), 'J. Smith')
  const email = screen.getByLabelText('Email (optional)')
  await user.type(email, 'JANE@northwind.example{Enter}')
  await screen.findByRole('button', { name: 'Save anyway' })
  expect(email).toHaveAccessibleDescription('Jane Smith already has this email.')
  expect(api.writes()).toEqual([])
  await user.click(screen.getByRole('button', { name: 'Save anyway' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()).toHaveLength(1)
})
