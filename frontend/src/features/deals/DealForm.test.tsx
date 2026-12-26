import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Contact, Deal } from '../../api/types'
import { fakeApi, get, json, renderWithApp, type Answer } from '../../test-utils'
import { contactOptions, DealForm, NEEDS_LINK } from './DealForm'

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
  {
    id: 4,
    name: 'Acme',
    website: null,
    industry: null,
    notes: null,
    contact_count: 1,
    open_deal_count: 0,
    created_at: '',
    updated_at: '',
  },
]
const person = (id: number, name: string, orgId: number | null, orgName: string | null): Contact => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization_id: orgId,
  organization_name: orgName,
  created_at: '',
  updated_at: '',
})
const CONTACTS = [
  person(1, 'Ada Acme', 4, 'Acme'),
  person(2, 'Ben Carter', null, null),
  person(3, 'Oliver Shaw', 3, 'Northwind Traders'),
  person(4, 'Zoe North', 3, 'Northwind Traders'),
]
const WON: Deal = {
  id: 20,
  name: 'Annual support plan',
  stage: 'won',
  value_cents: 4_200_000,
  probability: 100,
  close_date: '2026-10-05',
  position: 1,
  organization_id: 3,
  organization_name: 'Northwind Traders',
  main_contact_id: 3,
  main_contact_name: 'Oliver Shaw',
  late: false,
  created_at: '',
  updated_at: '',
}

function setup(deal?: Deal, extra: Answer[] = []) {
  const api = fakeApi(...extra, get('/organizations', ORGS), get('/contacts', CONTACTS), (c) =>
    c.method !== 'GET' ? json({ ...WON, ...(c.body as object) }, c.method === 'POST' ? 201 : 200) : undefined,
  )
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  renderWithApp(<DealForm open onOpenChange={onOpenChange} deal={deal} />)
  return { api, user, onOpenChange }
}

test("concern 4: the chosen organization's contacts come first, then everyone else", () => {
  expect(contactOptions(CONTACTS, 3, 'Northwind Traders').map((o) => [o.label, o.group])).toEqual([
    ['Oliver Shaw', 'Northwind Traders'],
    ['Zoe North', 'Northwind Traders'],
    ['Ada Acme', 'Other contacts'],
    ['Ben Carter', 'Other contacts'],
  ])
  expect(contactOptions(CONTACTS, null).map((o) => o.label)).toEqual([
    'Ada Acme',
    'Ben Carter',
    'Oliver Shaw',
    'Zoe North',
  ])
})

test('every field has a visible label, and the stage starts at New (R37, R48)', async () => {
  setup()
  for (const label of [
    'Name',
    'Organization',
    'Main contact',
    'Stage',
    'Probability (%)',
    'Value (US$)',
    'Close date (optional)',
  ]) {
    expect(screen.getByLabelText(label)).toBeVisible()
  }
  expect(screen.getByLabelText('Stage')).toHaveValue('new')
})

test('R9: a deal with neither link shows the message, linked to both pickers, and nothing is sent', async () => {
  const { api, user } = setup()
  await user.type(screen.getByLabelText('Name'), 'Route planning')
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(screen.getByLabelText('Organization')).toHaveAccessibleDescription(NEEDS_LINK)
  expect(screen.getByLabelText('Main contact')).toHaveAccessibleDescription(NEEDS_LINK)
  expect(screen.getByLabelText('Main contact')).toHaveAttribute('aria-invalid', 'true')
  expect(api.writes()).toEqual([])
})

test('choosing an organization lists its contacts first in the picker (concern 4)', async () => {
  const { user } = setup()
  await waitFor(() => expect(screen.getByLabelText('Organization')).toBeEnabled())
  await user.click(screen.getByLabelText('Organization'))
  await user.keyboard('northwind{Enter}')
  await user.click(screen.getByLabelText('Main contact'))
  const list = await screen.findByRole('listbox')
  expect(
    within(list)
      .getAllByRole('option')
      .map((o) => o.firstChild?.textContent),
  ).toEqual(['Oliver Shaw', 'Zoe North', 'Ada Acme', 'Ben Carter'])
})

test('a new deal sends cents, and no probability unless one was typed (R11)', async () => {
  const { api, user, onOpenChange } = setup()
  await user.type(screen.getByLabelText('Name'), 'Route planning')
  await user.click(screen.getByLabelText('Main contact'))
  await user.keyboard('ben{Enter}')
  await user.selectOptions(screen.getByLabelText('Stage'), 'proposal')
  await user.type(screen.getByLabelText('Value (US$)'), '28,500.50')
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0]).toEqual({
    method: 'POST',
    url: '/api/deals',
    body: {
      name: 'Route planning',
      organization_id: null,
      main_contact_id: 2,
      stage: 'proposal',
      value_cents: 2_850_050,
      probability: null,
      close_date: null,
    },
  })
})

test('a probability typed by hand is sent; a bad one is refused', async () => {
  const { api, user } = setup()
  await user.type(screen.getByLabelText('Name'), 'Route planning')
  await user.click(screen.getByLabelText('Organization'))
  await user.keyboard('acme{Enter}')
  await user.type(screen.getByLabelText('Probability (%)'), '150')
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(screen.getByLabelText('Probability (%)')).toHaveAccessibleDescription(/Enter a whole number from 0 to 100/)
  await user.clear(screen.getByLabelText('Probability (%)'))
  await user.type(screen.getByLabelText('Probability (%)'), '35')
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  await waitFor(() => expect(api.writes()).toHaveLength(1))
  expect(api.writes()[0].body).toMatchObject({ organization_id: 4, probability: 35 })
})

test('editing a Won deal back to an open stage asks first; Cancel sends nothing more (R15)', async () => {
  const { api, user, onOpenChange } = setup(WON, [
    (c) =>
      c.method === 'PUT' && !(c.body as { confirm_reopen?: boolean }).confirm_reopen
        ? json({ error: 'Confirm the reopen', fields: {}, needs_confirmation: 'reopen' }, 409)
        : undefined,
  ])
  await user.selectOptions(screen.getByLabelText('Stage'), 'proposal')
  expect(screen.getByLabelText('Probability (%)')).toHaveValue('20') // follows the stage (R11)
  await user.click(screen.getByRole('button', { name: 'Save deal' }))
  const dialog = await screen.findByRole('dialog', { name: 'Reopen Annual support plan?' })
  expect(dialog).toHaveAccessibleDescription('It will move from Won to Proposal, and its close date will be cleared.')
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: /Reopen/ })).not.toBeInTheDocument())
  expect(api.writes()).toHaveLength(1)
  expect(onOpenChange).not.toHaveBeenCalledWith(false)
})

test('confirming the reopen sends it with the new close date (R15)', async () => {
  const { api, user, onOpenChange } = setup(WON, [
    (c) =>
      c.method === 'PUT' && !(c.body as { confirm_reopen?: boolean }).confirm_reopen
        ? json({ error: 'Confirm the reopen', fields: {}, needs_confirmation: 'reopen' }, 409)
        : undefined,
  ])
  await user.selectOptions(screen.getByLabelText('Stage'), 'negotiation')
  await user.click(screen.getByRole('button', { name: 'Save deal' }))
  const dialog = await screen.findByRole('dialog', { name: 'Reopen Annual support plan?' })
  await user.type(within(dialog).getByLabelText('New expected close date (optional)'), '2027-03-31')
  await user.click(within(dialog).getByRole('button', { name: 'Reopen deal' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  const sent = api.writes()[1].body
  expect(sent).toMatchObject({
    stage: 'negotiation',
    confirm_reopen: true,
    new_close_date: '2027-03-31',
    probability: null,
  })
})

test('editing keeps a hand-set probability when the stage does not change', async () => {
  const deal = { ...WON, stage: 'proposal' as const, probability: 60 }
  const { api, user, onOpenChange } = setup(deal)
  expect(screen.getByLabelText('Probability (%)')).toHaveValue('60')
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Support plan 2027')
  await user.click(screen.getByRole('button', { name: 'Save deal' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  // null means "follow the stage", which keeps 60 while the stage stays the same.
  expect(api.writes()[0].body).toMatchObject({ name: 'Support plan 2027', probability: null, value_cents: 4_200_000 })
})

test('typing the old probability again after a stage change sends it (R11)', async () => {
  const { api, user, onOpenChange } = setup({ ...WON, stage: 'proposal', probability: 35 })
  const probability = screen.getByLabelText('Probability (%)')
  await user.selectOptions(screen.getByLabelText('Stage'), 'negotiation')
  expect(probability).toHaveValue('40')
  await user.clear(probability)
  await user.type(probability, '35')
  await user.click(screen.getByRole('button', { name: 'Save deal' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0].body).toMatchObject({ stage: 'negotiation', probability: 35 })
})

test('a typed probability that is cleared again follows the stage (R11)', async () => {
  const { api, user, onOpenChange } = setup({ ...WON, stage: 'proposal', probability: 35 })
  const probability = screen.getByLabelText('Probability (%)')
  await user.clear(probability)
  await user.type(probability, '60')
  await user.clear(probability)
  await user.selectOptions(screen.getByLabelText('Stage'), 'negotiation')
  expect(probability).toHaveValue('40')
  await user.click(screen.getByRole('button', { name: 'Save deal' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0].body).toMatchObject({ probability: null })
})
