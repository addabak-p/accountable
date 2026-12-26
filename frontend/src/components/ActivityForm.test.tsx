import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, json, renderWithApp } from '../test-utils'
import { ActivityForm, type EditableActivity } from './ActivityForm'

afterEach(() => vi.unstubAllGlobals())

const saved = (c: { method: string; body: unknown }) =>
  c.method !== 'GET' ? json({ id: 1, ...(c.body as object) }, 201) : undefined

const EXISTING: EditableActivity = {
  id: 5,
  type: 'call',
  description: 'Pricing call',
  at: '2026-12-10T10:03:27',
  follow_up_date: '2026-12-16',
  done: false,
  contact_id: null,
  deal_id: 9,
}

test('every field has a visible label, and the description is required (R8, R48)', async () => {
  const api = fakeApi(saved)
  const user = userEvent.setup()
  renderWithApp(<ActivityForm open onOpenChange={vi.fn()} target={{ deal_id: 9 }} />)
  expect(screen.getByRole('group', { name: 'Type' })).toBeVisible()
  for (const label of ['Note', 'Call', 'Email', 'Description', 'Happened at', 'Follow-up date (optional)']) {
    expect(screen.getByLabelText(label)).toBeVisible()
  }
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(screen.getByLabelText('Description')).toHaveAccessibleDescription('Required')
  expect(api.writes()).toEqual([])
})

test('a new activity left at "now" is timed by the server, to the second', async () => {
  const api = fakeApi(saved)
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  renderWithApp(<ActivityForm open onOpenChange={onOpenChange} target={{ deal_id: 9 }} />)
  await user.click(screen.getByLabelText('Email'))
  await user.type(screen.getByLabelText('Description'), 'Sent the quote')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0]).toEqual({
    method: 'POST',
    url: '/api/activities',
    body: {
      deal_id: 9,
      type: 'email',
      description: 'Sent the quote',
      happened_at: null,
      follow_up_date: null,
      done: false,
    },
  })
})

test('editing keeps the exact time unless it is changed', async () => {
  const api = fakeApi(saved)
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  renderWithApp(<ActivityForm open onOpenChange={onOpenChange} activity={EXISTING} />)
  expect(screen.getByLabelText('Happened at')).toHaveValue('2026-12-10T10:03')
  await user.click(screen.getByLabelText('Follow-up done'))
  await user.click(screen.getByRole('button', { name: 'Save activity' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0]).toMatchObject({
    method: 'PUT',
    url: '/api/activities/5',
    body: {
      deal_id: 9,
      contact_id: null,
      happened_at: '2026-12-10T10:03:27',
      done: true,
      follow_up_date: '2026-12-16',
    },
  })
})

test('a time typed in is sent as typed', async () => {
  const api = fakeApi(saved)
  const onOpenChange = vi.fn()
  const user = userEvent.setup()
  renderWithApp(<ActivityForm open onOpenChange={onOpenChange} activity={EXISTING} />)
  fireEvent.change(screen.getByLabelText('Happened at'), { target: { value: '2026-12-09T16:45' } })
  await user.click(screen.getByRole('button', { name: 'Save activity' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0].body).toMatchObject({ happened_at: '2026-12-09T16:45:00' })
})

test('from the dashboard, "Log it on" chooses a deal or a contact and is required', async () => {
  const deals = [{ id: 9, name: 'Route planning', organization_name: 'Halden Logistics' }]
  const contacts = [{ id: 9, name: 'Priya Nair', organization_name: 'Halden Logistics' }]
  const answer = (c: { method: string; url: string; body: unknown }) => {
    if (c.method === 'GET' && c.url === '/api/deals') return json(deals)
    if (c.method === 'GET' && c.url === '/api/contacts') return json(contacts)
    return saved(c)
  }
  const api = fakeApi(answer)
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  renderWithApp(<ActivityForm open onOpenChange={onOpenChange} />)
  await user.type(screen.getByLabelText('Description'), 'Called about the pilot')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(screen.getByLabelText('Log it on')).toHaveAccessibleDescription('Choose a deal or a contact')
  expect(api.writes()).toEqual([])

  // The contact and the deal share id 9: the picker keeps them apart.
  await user.click(screen.getByLabelText('Log it on'))
  await user.click(await screen.findByRole('option', { name: /Priya Nair/ }))
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  expect(api.writes()[0]).toMatchObject({ body: { contact_id: 9, description: 'Called about the pilot' } })
  expect((api.writes()[0]!.body as Record<string, unknown>).deal_id).toBeUndefined()
})
