import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Dashboard } from '../../api/types'
import { aContact, aDeal, anActivity, anOrganization, fakeApi, get, on, renderRoute } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  revenue_cents: (i + 1) * 1_000_00,
  deals_won: i,
}))

const data = (over: Partial<Dashboard> = {}): Dashboard => ({
  today: '2026-12-14',
  kpis: {
    revenue_won_this_month_cents: 12_000_00,
    revenue_won_last_month_cents: 11_000_00,
    deals_won_this_month: 11,
    deals_won_last_month: 10,
    open_pipeline_cents: 50_000_00,
    open_deal_count: 2,
    expected_revenue_cents: 9_000_00,
    late_count: 1,
  },
  monthly: MONTHS,
  funnel: [
    { stage: 'new', count: 4, value_cents: 80_000_00 },
    { stage: 'qualified', count: 2, value_cents: 40_000_00 },
  ],
  pipeline: [
    { stage: 'new', count: 1, value_cents: 10_000_00, expected_cents: 500_00 },
    { stage: 'proposal', count: 1, value_cents: 40_000_00, expected_cents: 8_000_00 },
    { stage: 'negotiation', count: 0, value_cents: 0, expected_cents: 0 },
  ],
  follow_ups: {
    overdue: [
      anActivity({
        id: 1,
        description: 'Send the quote',
        follow_up_date: '2026-12-10',
        deal: { id: 5, name: 'Route planning' },
      }),
    ],
    upcoming: [
      anActivity({
        id: 2,
        description: 'Book a demo',
        follow_up_date: '2026-12-16',
        contact: { id: 3, name: 'Jane Smith', deleted: false },
      }),
    ],
  },
  recent: [
    {
      kind: 'stage',
      id: 1,
      at: '2026-12-13T10:00:00',
      from_stage: 'new',
      to_stage: 'proposal',
      deal: { id: 5, name: 'Route planning' },
    },
    anActivity({ id: 3, description: 'Agreed the scope', deal: { id: 5, name: 'Route planning' } }),
    anActivity({
      id: 4,
      description: 'Left a message',
      contact: { id: 9, name: 'Jane Doe', deleted: true },
      organization: { id: 7, name: 'Northwind' },
    }),
  ],
  ...over,
})

const show = (dashboard = data()) => {
  const server = fakeApi(
    get('/dashboard', dashboard),
    get('/deals', [aDeal()]),
    get('/organizations', [anOrganization()]),
    get('/contacts', [aContact()]),
    on('POST', '/activities/1/done', {}),
  )
  return { ...server, router: renderRoute('/') }
}
const panel = async (name: string) => within(await screen.findByRole('region', { name }))

test('the tiles show this month beside last month, and mark late deals (R39)', async () => {
  show()
  const tiles = await screen.findByRole('region', { name: 'Key figures' })
  expect(tiles).toHaveTextContent('Revenue won this monthUS$12,000Last month (November): US$11,000')
  expect(tiles).toHaveTextContent('2 open deals')
  expect(within(tiles).getByText('1 Late')).toBeInTheDocument()
})

test('every chart can be read as a table (R51)', async () => {
  const user = userEvent.setup()
  show()
  const asTable = async (name: string) => {
    const chart = await panel(name)
    await user.click(chart.getByRole('button', { name: 'Show as table' }))
    return chart.getAllByRole('row').map((r) => r.textContent)
  }
  expect((await asTable('Revenue won')).at(-1)).toBe('December 2026US$12,000')
  expect((await asTable('Deals won')).at(-1)).toBe('December 202611')
  expect((await asTable('Sales funnel')).at(-1)).toBe('Qualified2US$40,00050%')
  expect((await asTable('Open pipeline'))[2]).toBe('Proposal1US$40,00080%US$8,000')
})

test('follow-ups are grouped, linked and can be marked done (R44)', async () => {
  const user = userEvent.setup()
  const { writes } = show()
  const overdue = within(await screen.findByRole('list', { name: 'Overdue follow-ups' }))
  expect(overdue.getByRole('link', { name: 'Route planning' })).toHaveAttribute('href', '/deals/5')
  const upcoming = within(screen.getByRole('list', { name: 'Upcoming follow-ups' }))
  expect(upcoming.getByRole('link', { name: 'Jane Smith' })).toHaveAttribute('href', '/contacts/3')
  await user.click(overdue.getByRole('button', { name: 'Mark done: Send the quote' }))
  await waitFor(() => expect(writes()).toMatchObject([{ method: 'POST', url: '/api/activities/1/done' }]))
})

test('recent activity names the deal and who it was with (R45, concerns 3 and 13)', async () => {
  show()
  const recent = await panel('Recent activity')
  expect(recent.getByText('Moved from New to Proposal')).toBeInTheDocument()
  // Logged on the deal, so it shows the deal's main contact once the deals have loaded.
  const scope = recent.getByText('Agreed the scope').closest('li') as HTMLElement
  await waitFor(() => expect(scope).toHaveTextContent('Jane Smith · Route planning'))
  const message = recent.getByText('Left a message').closest('li') as HTMLElement
  expect(within(message).getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/7')
})

test('with nothing to show, the panels say so', async () => {
  show(data({ follow_ups: { overdue: [], upcoming: [] }, recent: [] }))
  expect(await screen.findByText('No follow-ups due this week.')).toBeInTheDocument()
  expect(screen.getByText('Nothing has happened yet.')).toBeInTheDocument()
})

test('Log activity and Add deal open their forms', async () => {
  const user = userEvent.setup()
  show()
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
})

test('search finds records of every kind; the arrows choose one and Enter opens it (R54)', async () => {
  const user = userEvent.setup()
  const { router } = show()
  const box = screen.getByRole('combobox', { name: 'Search deals, organizations and contacts' })
  await screen.findByRole('region', { name: 'Key figures' })
  await user.keyboard('/')
  expect(box).toHaveFocus()
  await user.keyboard('northwind')
  const options = await screen.findAllByRole('option')
  expect(options).toHaveLength(3) // the organization, and the deal and contact that belong to it
  expect(options[0]).toHaveAttribute('aria-selected', 'true')
  expect(box).toHaveAttribute('aria-activedescendant', options[0]!.id)
  await user.keyboard('{ArrowDown}')
  expect(options[1]).toHaveAttribute('aria-selected', 'true')
  await user.keyboard('{ArrowUp}{ArrowUp}')
  expect(options[2]).toHaveAttribute('aria-selected', 'true') // wraps round
  await user.keyboard('{Enter}')
  expect(router.state.location.pathname).toMatch(/^\/(deals\/5|organizations\/7|contacts\/3)$/)
})

test('search closes with Escape, says when nothing matches, clears, and opens a clicked result', async () => {
  const user = userEvent.setup()
  const { router } = show()
  const box = screen.getByRole('combobox', { name: 'Search deals, organizations and contacts' })
  await user.type(box, 'zzz')
  expect(await screen.findByText('Nothing matches “zzz”.')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(box).toHaveAttribute('aria-expanded', 'false')
  await user.keyboard('{ArrowDown}')
  expect(box).toHaveAttribute('aria-expanded', 'true')
  await user.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(box).toHaveValue('')
  await user.type(box, 'route')
  await user.click(await screen.findByRole('option', { name: /Route planning/ }))
  expect(router.state.location.pathname).toBe('/deals/5')
})
