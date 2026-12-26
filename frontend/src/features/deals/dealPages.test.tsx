import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Deal } from '../../api/types'
import { aContact, aDeal, anActivity, anOrganization, fakeApi, get, json, on, renderRoute } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const HISTORY = [
  { id: 1, deal_id: 5, from_stage: null, to_stage: 'new', changed_at: '2026-12-01T09:00:00' },
  { id: 2, deal_id: 5, from_stage: 'new', to_stage: 'proposal', changed_at: '2026-12-05T09:00:00' },
]
const lists = [get('/organizations', [anOrganization()]), get('/contacts', [aContact()])]

/** A deal page on a server that saves moves. */
function dealPage(deal: Deal) {
  let current = deal
  const server = fakeApi(
    (c) => {
      if (c.url !== '/api/deals/5/move') return undefined
      current = { ...current, stage: (c.body as { stage: Deal['stage'] }).stage }
      return json(current)
    },
    (c) => (c.method === 'GET' && c.url === '/api/deals/5' ? json(current) : undefined),
    get('/deals/5/history', HISTORY),
    get('/deals/5/timeline', [anActivity({ follow_up_date: '2030-01-05', deal: { id: 5, name: deal.name } })]),
    on('POST', '/activities/11/done', {}),
    on('DELETE', '/activities/11', null, 204),
    get('/deals/5/delete-check', { name: deal.name, activity_count: 1, is_open: true }),
    on('DELETE', '/deals/5', null, 204),
    get('/deals', []),
    ...lists,
  )
  return { ...server, router: renderRoute('/deals/5') }
}
const stageButton = (name: string) => within(screen.getByRole('group', { name: 'Stage' })).getByRole('button', { name })

test('a deal page shows the figures, the links and the stage history (R30)', async () => {
  dealPage(aDeal({ late: true }))
  expect(await screen.findByRole('heading', { level: 1, name: /Route planning/ })).toHaveTextContent('Late')
  expect(screen.getByText('US$5,700')).toBeInTheDocument() // 20% of US$28,500
  expect(screen.getAllByRole('link', { name: 'Northwind' })[0]).toHaveAttribute('href', '/organizations/7')
  expect(screen.getAllByRole('link', { name: 'Jane Smith' })[0]).toHaveAttribute('href', '/contacts/3')
  const history = within(await screen.findByRole('table'))
  expect(history.getAllByRole('row').map((r) => r.textContent)).toEqual([
    'FromToDate',
    expect.stringMatching(/^AddedNew/),
    expect.stringMatching(/^NewProposal/),
  ])
})

test('a deal with no links and no close date says so', async () => {
  dealPage(
    aDeal({
      organization_id: null,
      organization_name: null,
      main_contact_id: null,
      main_contact_name: null,
      close_date: null,
    }),
  )
  expect(await screen.findByText('No close date')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Northwind' })).toBeNull()
})

test('a stage button moves the deal at once; the current stage does nothing (R14)', async () => {
  const user = userEvent.setup()
  const { writes } = dealPage(aDeal())
  await screen.findByRole('group', { name: 'Stage' })
  await user.click(stageButton('Proposal'))
  expect(writes()).toEqual([])
  await user.click(stageButton('Negotiation'))
  await waitFor(() => expect(stageButton('Negotiation')).toHaveAttribute('aria-pressed', 'true'))
  expect(writes()).toMatchObject([{ url: '/api/deals/5/move', body: { stage: 'negotiation' } }])
})

test('reopening asks first; confirming sends the new date and returns focus to the stage (R15)', async () => {
  const user = userEvent.setup()
  const { writes } = dealPage(aDeal({ stage: 'won' }))
  await screen.findByRole('group', { name: 'Stage' })
  await user.click(stageButton('Proposal'))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(writes()).toEqual([])
  await user.click(stageButton('Proposal'))
  await user.type(screen.getByLabelText('New expected close date (optional)'), '2027-02-01')
  await user.click(screen.getByRole('button', { name: 'Reopen deal' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(writes()).toMatchObject([{ body: { stage: 'proposal', confirm_reopen: true, new_close_date: '2027-02-01' } }])
  await waitFor(() => expect(stageButton('Proposal')).toHaveAttribute('aria-pressed', 'true'))
})

test('timeline entries can be marked done, edited and deleted (R31)', async () => {
  const user = userEvent.setup()
  const { writes } = dealPage(aDeal())
  await user.click(await screen.findByRole('button', { name: 'Mark done' }))
  await waitFor(() => expect(writes()).toMatchObject([{ url: '/api/activities/11/done' }]))
  await user.click(screen.getByRole('button', { name: 'Edit activity' }))
  expect(within(screen.getByRole('dialog', { name: 'Edit activity' })).getByLabelText('Description')).toHaveValue(
    'Called about pricing',
  )
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Delete activity' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Delete this activity?' }))
  expect(dialog.getByText('“Called about pricing” will be removed from every timeline.')).toBeVisible()
  await user.click(dialog.getByRole('button', { name: 'Delete activity' }))
  await waitFor(() => expect(writes()).toHaveLength(2))
  expect(writes()[1]).toMatchObject({ method: 'DELETE', url: '/api/activities/11' })
})

test('Edit and Log activity open their forms; Delete goes to the list', async () => {
  const user = userEvent.setup()
  const { router } = dealPage(aDeal())
  await user.click(await screen.findByRole('button', { name: 'Edit deal' }))
  expect(screen.getByRole('dialog', { name: 'Edit Route planning' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Delete deal' }))
  const dialog = within(screen.getByRole('dialog'))
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Delete deal' })).toBeEnabled())
  await user.click(dialog.getByRole('button', { name: 'Delete deal' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/deals'))
  expect(await screen.findByText('No deals yet. Add one to get started.')).toBeInTheDocument()
})

test('the deals table shows the figures, sorts by stage in board order and opens a deal (R27)', async () => {
  const user = userEvent.setup()
  const bare = { organization_id: null, organization_name: null, main_contact_id: null, main_contact_name: null }
  fakeApi(
    get('/deals', [
      aDeal({ id: 1, name: 'Alpha', stage: 'won', late: false }),
      aDeal({ id: 2, name: 'Beta', stage: 'new', close_date: null, ...bare }),
      aDeal({ id: 3, name: 'Gamma', late: true }),
    ]),
    ...lists,
  )
  const router = renderRoute('/deals')
  const gamma = (await screen.findByRole('link', { name: 'Gamma' })).closest('tr') as HTMLElement
  expect(gamma).toHaveTextContent('US$28,500')
  expect(gamma).toHaveTextContent('20%')
  expect(within(gamma).getByText('Late')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Beta' }).closest('tr')).toHaveTextContent('No close date')
  await user.click(screen.getByRole('button', { name: 'Stage' }))
  expect(screen.getAllByRole('link', { name: /^(Alpha|Beta|Gamma)$/ }).map((l) => l.textContent)).toEqual([
    'Beta',
    'Gamma',
    'Alpha',
  ])
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Edit Gamma' }))
  expect(screen.getByRole('dialog', { name: 'Edit Gamma' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(within(gamma).getByText('US$28,500'))
  expect(router.state.location.pathname).toBe('/deals/3')
})
