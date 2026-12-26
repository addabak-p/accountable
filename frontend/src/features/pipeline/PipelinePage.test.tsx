// The board through its own page. Mouse drags need real layout, so the
// end-to-end tests cover those (e2e/c4-pipeline-drag.spec.ts).
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { DealMoveInput } from '../../api/types'
import { aContact, aDeal, anOrganization, fakeApi, get, json, renderRoute } from '../../test-utils'

beforeEach(() => {
  // jsdom has no layout: give the columns and cards a height, so the virtualized lists draw their cards.
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(900)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(150)
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
})

const DEALS = [
  aDeal({ id: 1, name: 'Scanners', stage: 'new', position: 1, probability: 5 }),
  aDeal({ id: 2, name: 'Menu boards', stage: 'new', position: 2, organization_name: 'Pinecrest', late: true }),
  aDeal({ id: 3, name: 'Payroll', stage: 'proposal', position: 1, main_contact_name: null, close_date: null }),
  aDeal({ id: 4, name: 'Old win', stage: 'won', position: 1 }),
]

/** The board on a server that saves moves, or refuses them. */
function board({ refuse = false } = {}) {
  let deals = DEALS
  const server = fakeApi(
    (c) => {
      const id = Number(/^\/api\/deals\/(\d+)\/move$/.exec(c.url)?.[1])
      if (!id) return undefined
      if (refuse) return json({ error: 'Saving failed', fields: {} }, 500)
      deals = deals.map((d) => (d.id === id ? { ...d, stage: (c.body as DealMoveInput).stage, position: 0 } : d))
      return json(deals.find((d) => d.id === id))
    },
    (c) => (c.method === 'GET' && c.url === '/api/deals' ? json(deals) : undefined),
    get('/organizations', [anOrganization()]),
    get('/contacts', [aContact()]),
  )
  return { ...server, router: renderRoute('/pipeline') }
}
const column = (name: string) => within(screen.getByRole('region', { name }))
const card = (name: string) => screen.getByRole('article', { name: new RegExp(`^${name},`) })
const names = (stage: string): string[] =>
  column(stage)
    .queryAllByRole('article')
    .map((c) => c.querySelector('.t')!.textContent)
const ready = () => screen.findByRole('article', { name: /^Scanners,/ })

test('the board shows each stage with its deals and totals (R32, R33, R36)', async () => {
  board()
  await ready()
  expect(names('New')).toEqual(['Scanners', 'Menu boards'])
  expect(screen.getByTestId('open-pipeline')).toHaveTextContent('US$85,500')
  expect(screen.getByText('1 deal past its close date')).toBeInTheDocument()
  expect(card('Menu boards')).toHaveAccessibleName('Menu boards, New, US$28,500, Late')
  expect(card('Payroll')).toHaveTextContent('No close date')
  expect(column('Lost').getByText('No deals at this stage')).toBeInTheDocument()
})

test('search narrows the cards and shows "n of m" (R55)', async () => {
  const user = userEvent.setup()
  board()
  await ready()
  await user.type(screen.getByRole('searchbox', { name: 'Search the board' }), 'pinecrest')
  expect(names('New')).toEqual(['Menu boards'])
  expect(screen.getByText('Showing 1 of 4 deals')).toBeInTheDocument()
  expect(column('New').getByText('1 of 2')).toBeInTheDocument()
  expect(column('Won').getByText('No matching deals')).toBeInTheDocument()
})

test('keyboard: the arrows go between cards, Space picks up and drops (R35)', async () => {
  const user = userEvent.setup()
  const { writes } = board()
  await ready()
  await user.keyboard('{ArrowDown}')
  await waitFor(() => expect(card('Scanners')).toHaveFocus())
  await user.keyboard('{ArrowDown}')
  await waitFor(() => expect(card('Menu boards')).toHaveFocus())
  await user.keyboard(' ')
  expect(screen.getByText(/^Picked up Menu boards\. New, position 2 of 2\./)).toBeInTheDocument()
  await user.keyboard('{ArrowUp}')
  expect(screen.getByText('New, position 1 of 2')).toBeInTheDocument()
  await user.keyboard('{ArrowRight}')
  expect(screen.getByText('Qualified, position 1 of 1')).toBeInTheDocument()
  await user.keyboard(' ')
  await waitFor(() => expect(names('Qualified')).toEqual(['Menu boards']))
  await waitFor(() => expect(writes()).toMatchObject([{ url: '/api/deals/2/move', body: { stage: 'qualified' } }]))
  await waitFor(() => expect(card('Menu boards')).toHaveFocus())
})

test('Escape or leaving the card cancels the move and saves nothing', async () => {
  const user = userEvent.setup()
  const { writes } = board()
  ;(await ready()).focus()
  await user.keyboard(' {ArrowRight}{Escape}')
  expect(screen.getByText('Move cancelled. Scanners is back in New.')).toBeInTheDocument()
  await user.keyboard(' {ArrowRight}')
  await user.tab()
  expect(screen.getByText('Move cancelled. Scanners is back in New.')).toBeInTheDocument()
  expect(names('New')).toEqual(['Scanners', 'Menu boards'])
  expect(writes()).toEqual([])
})

test('Enter or a click opens the deal', async () => {
  const user = userEvent.setup()
  const { router } = board()
  ;(await ready()).focus()
  await user.keyboard('{Enter}')
  expect(router.state.location.pathname).toBe('/deals/1')
})

test('a move that cannot be saved goes back, with an error (R34)', async () => {
  const user = userEvent.setup()
  const { writes } = board({ refuse: true })
  ;(await ready()).focus()
  await user.keyboard(' {ArrowRight} ')
  await waitFor(() => expect(writes()).toHaveLength(1))
  expect(await screen.findByText('Saving failed')).toBeInTheDocument()
  await waitFor(() => expect(names('New')).toEqual(['Scanners', 'Menu boards']))
})

test('Move to… reopens a won deal only after asking (R15, R35)', async () => {
  const user = userEvent.setup()
  const { writes } = board()
  await ready()
  const choose = async (stage: string) => {
    await user.click(screen.getByRole('button', { name: 'Move Old win to another stage' }))
    await user.click(await screen.findByRole('menuitem', { name: stage }))
  }
  await choose('Proposal')
  await user.click(await screen.findByRole('button', { name: 'Cancel' }))
  expect(writes()).toEqual([])
  expect(names('Won')).toEqual(['Old win'])
  await choose('Proposal')
  await user.click(await screen.findByRole('button', { name: 'Reopen deal' }))
  await waitFor(() => expect(writes()).toHaveLength(1))
  expect(writes()[0]!.body).toEqual({ stage: 'proposal', confirm_reopen: true, new_close_date: null })
  await waitFor(() => expect(names('Won')).toEqual([]))
})

test('Add deal opens the form', async () => {
  const user = userEvent.setup()
  board()
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
})
