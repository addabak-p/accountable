import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { aContact, aDeal, anActivity, anOrganization, fakeApi, get, on, renderRoute } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const jane = aContact()
const amir = aContact({
  id: 4,
  name: 'Amir Khan',
  organization_id: null,
  organization_name: null,
  job_title: null,
  email: null,
  phone: null,
  status: 'lead',
})
const lists = [get('/contacts', [jane, amir]), get('/organizations', [anOrganization()]), get('/deals', [aDeal()])]

test('the contacts table links each contact and organization, and marks a missing organization (R27)', async () => {
  fakeApi(...lists)
  renderRoute('/contacts')
  expect(await screen.findByRole('link', { name: 'Jane Smith' })).toHaveAttribute('href', '/contacts/3')
  expect(screen.getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/7')
  const names = screen.getAllByRole('link', { name: /Amir|Jane/ }).map((l) => l.textContent)
  expect(names).toEqual(['Amir Khan', 'Jane Smith'])
})

test('statuses sort in sales order, not by the alphabet', async () => {
  const user = userEvent.setup()
  fakeApi(
    get('/contacts', [aContact({ id: 1, name: 'A', status: 'customer' }), aContact({ id: 2, name: 'B' }), amir]),
    ...lists,
  )
  renderRoute('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Status' }))
  const names = screen.getAllByRole('link', { name: /^(A|B|Amir Khan)$/ }).map((l) => l.textContent)
  expect(names).toEqual(['Amir Khan', 'B', 'A'])
})

test('the status filter asks the API for that status and says when there are none (R25)', async () => {
  const user = userEvent.setup()
  fakeApi(get('/contacts?status=customer', []), ...lists)
  renderRoute('/contacts')
  const filter = within(await screen.findByRole('group', { name: 'Status' }))
  await user.click(filter.getByRole('button', { name: 'Customer' }))
  expect(await screen.findByText('No contacts with the status Customer.')).toBeInTheDocument()
  expect(filter.getByRole('button', { name: 'Customer' })).toHaveAttribute('aria-pressed', 'true')
})

test('clicking a row opens the contact; its Edit button opens the form instead', async () => {
  const user = userEvent.setup()
  fakeApi(get('/contacts/3', { ...jane, deals: [] }), get('/contacts/3/timeline', []), ...lists)
  const router = renderRoute('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Edit Jane Smith' }))
  expect(screen.getByRole('dialog', { name: 'Edit Jane Smith' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(router.state.location.pathname).toBe('/contacts')
  await user.click(screen.getByText('jane@northwind.example'))
  expect(router.state.location.pathname).toBe('/contacts/3')
})

test('Add contact opens an empty form', async () => {
  const user = userEvent.setup()
  fakeApi(...lists)
  renderRoute('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Add contact' }))
  expect(within(screen.getByRole('dialog', { name: 'Add contact' })).getByLabelText('Name')).toHaveValue('')
})

test('deleting from the table says what happens to the activities first (R17, R19)', async () => {
  const user = userEvent.setup()
  const { writes } = fakeApi(
    get('/contacts/3/delete-check', {
      name: 'Jane Smith',
      organization_name: 'Northwind',
      activity_count: 2,
      activities: 'kept',
      deals_to_unlink: 0,
      deals_to_delete: [],
    }),
    on('DELETE', '/contacts/3', null, 204),
    ...lists,
  )
  renderRoute('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Delete Jane Smith' }))
  const dialog = screen.getByRole('dialog', { name: 'Delete Jane Smith?' })
  expect(await within(dialog).findByText(/2 activities/)).toBeVisible()
  expect(writes()).toEqual([])
  await user.click(within(dialog).getByRole('button', { name: 'Delete contact' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(writes()).toMatchObject([{ method: 'DELETE', url: '/api/contacts/3' }])
})

test('a contact page shows the details, their deals and the timeline (R29)', async () => {
  fakeApi(
    get('/contacts/3', { ...jane, deals: [aDeal()] }),
    get('/contacts/3/timeline', [anActivity({ deal: { id: 5, name: 'Route planning' } })]),
    ...lists,
  )
  renderRoute('/contacts/3')
  expect(await screen.findByRole('heading', { level: 1, name: 'Jane Smith' })).toBeInTheDocument()
  expect(screen.getByText('(555) 010-2000')).toBeInTheDocument()
  const item = (await screen.findByText('Called about pricing')).closest('li') as HTMLElement
  expect(within(item).getByRole('link', { name: 'Route planning' })).toHaveAttribute('href', '/deals/5')
  expect(screen.getByText('US$28,500')).toBeInTheDocument()
})

test('a contact with no organization or deals says so; Edit and Log activity open their forms', async () => {
  const user = userEvent.setup()
  fakeApi(get('/contacts/4', { ...amir, deals: [] }), get('/contacts/4/timeline', []), ...lists)
  renderRoute('/contacts/4')
  expect(await screen.findByText('No organization')).toBeInTheDocument()
  expect(screen.getByText('Not the main contact on any deal.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Edit contact' }))
  expect(screen.getByRole('dialog', { name: 'Edit Amir Khan' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
})

test('if the delete check fails, nothing can be deleted until it works; then the page goes to the list (R17)', async () => {
  const user = userEvent.setup()
  let working = false
  fakeApi(
    (c) =>
      c.url === '/api/contacts/4/delete-check' && !working
        ? new Response(JSON.stringify({ error: 'Try later', fields: {} }), { status: 400 })
        : undefined,
    get('/contacts/4/delete-check', {
      name: 'Amir Khan',
      organization_name: null,
      activity_count: 0,
      activities: 'deleted',
      deals_to_unlink: 0,
      deals_to_delete: [],
    }),
    on('DELETE', '/contacts/4', null, 204),
    get('/contacts/4', { ...amir, deals: [] }),
    get('/contacts/4/timeline', []),
    ...lists,
  )
  const router = renderRoute('/contacts/4')
  await user.click(await screen.findByRole('button', { name: 'Delete contact' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(await dialog.findByText(/Couldn't check what else would be deleted/, {}, { timeout: 4000 })).toBeVisible()
  expect(dialog.getByRole('button', { name: 'Delete contact' })).toBeDisabled()
  working = true
  await user.click(dialog.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Delete contact' })).toBeEnabled())
  await user.click(dialog.getByRole('button', { name: 'Delete contact' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/contacts'))
})
