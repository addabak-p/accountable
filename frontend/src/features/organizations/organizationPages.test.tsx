import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { aContact, aDeal, anActivity, anOrganization, fakeApi, get, on, renderRoute } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const org = anOrganization({ notes: 'Prefers email' })
const detail = { ...org, contacts: [aContact()], deals: [aDeal()] }
const CHECK = {
  name: 'Northwind',
  contacts_to_unlink: 1,
  deals_to_unlink: 0,
  deals_to_delete: [],
  activities_to_delete: 0,
}

test('an organization page shows its details, contacts, deals and timeline (R28)', async () => {
  fakeApi(
    get('/organizations/7', detail),
    get('/organizations/7/timeline', [
      anActivity({ contact: { id: 3, name: 'Jane Smith', deleted: false } }),
      {
        kind: 'stage',
        id: 1,
        at: '2026-12-09T10:00:00',
        from_stage: 'new',
        to_stage: 'proposal',
        deal: { id: 5, name: 'Route planning' },
      },
    ]),
  )
  renderRoute('/organizations/7')
  expect(await screen.findByRole('heading', { level: 1, name: 'Northwind' })).toBeInTheDocument()
  expect(screen.getByText('Prefers email')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Route planning' })).toHaveAttribute('href', '/deals/5')
  const moved = (await screen.findByText('Moved from New to Proposal')).closest('li') as HTMLElement
  expect(within(moved).getByRole('link', { name: 'Route planning' })).toBeInTheDocument()
})

test('an organization with nothing linked says so', async () => {
  fakeApi(
    get('/organizations/7', { ...org, website: null, notes: null, contacts: [], deals: [] }),
    get('/organizations/7/timeline', []),
  )
  renderRoute('/organizations/7')
  expect(await screen.findByText('No contacts at this organization.')).toBeInTheDocument()
  expect(screen.getByText('No deals with this organization.')).toBeInTheDocument()
  expect(await screen.findByText('No activity yet.')).toBeInTheDocument()
})

test('Edit opens the form; Delete says who loses the link, then goes to the list', async () => {
  const user = userEvent.setup()
  fakeApi(
    get('/organizations/7', detail),
    get('/organizations/7/timeline', []),
    get('/organizations/7/delete-check', CHECK),
    on('DELETE', '/organizations/7', null, 204),
    get('/organizations', []),
  )
  const router = renderRoute('/organizations/7')
  await user.click(await screen.findByRole('button', { name: 'Edit organization' }))
  expect(screen.getByRole('dialog', { name: 'Edit Northwind' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Delete organization' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Delete Northwind?' }))
  expect(await dialog.findByText(/1 contact/)).toBeVisible()
  await user.click(dialog.getByRole('button', { name: 'Delete organization' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/organizations'))
  expect(await screen.findByText('No organizations yet. Add one to get started.')).toBeInTheDocument()
})

test('the table opens the add form, the edit form and the record', async () => {
  const user = userEvent.setup()
  fakeApi(
    get('/organizations', [org]),
    get('/organizations/7', detail),
    get('/organizations/7/timeline', []),
    get('/organizations/7/delete-check', CHECK),
  )
  const router = renderRoute('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Add organization' }))
  expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(await screen.findByRole('button', { name: 'Edit Northwind' }))
  expect(screen.getByRole('dialog', { name: 'Edit Northwind' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Delete Northwind' }))
  expect(screen.getByRole('dialog', { name: 'Delete Northwind?' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByText('Retail'))
  expect(router.state.location.pathname).toBe('/organizations/7')
})
