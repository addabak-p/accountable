import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { ActivityEntry, StageEntry, TimelineEntry } from '../api/types'
import { fakeApi, renderWithApp } from '../test-utils'
import { stageChangeText, Timeline } from './Timeline'

afterEach(() => vi.unstubAllGlobals())

const TODAY = '2026-12-14'

const activity = (over: Partial<ActivityEntry>): ActivityEntry => ({
  kind: 'activity',
  id: 1,
  type: 'call',
  description: 'Called about pricing',
  at: '2026-12-10T10:00:00',
  follow_up_date: null,
  done: false,
  contact: null,
  deal: null,
  organization: null,
  ...over,
})
const change = (from: StageEntry['from_stage'], to: StageEntry['to_stage']): StageEntry => ({
  kind: 'stage',
  id: 9,
  at: '2026-12-09T10:00:00',
  from_stage: from,
  to_stage: to,
  deal: { id: 5, name: 'Route planning' },
})

test('stage changes read as spec 2.5 and concern 5 say', () => {
  expect(stageChangeText(change(null, 'proposal'))).toBe('Added at Proposal')
  expect(stageChangeText(change('proposal', 'negotiation'))).toBe('Moved from Proposal to Negotiation')
  expect(stageChangeText(change('won', 'proposal'))).toBe('Reopened: moved from Won to Proposal')
  expect(stageChangeText(change('lost', 'new'))).toBe('Reopened: moved from Lost to New')
  expect(stageChangeText(change('won', 'lost'))).toBe('Moved from Won to Lost') // not a reopen (R16)
})

function show(entries: TimelineEntry[], context: 'organization' | 'contact' | 'deal' = 'organization') {
  fakeApi()
  renderWithApp(<Timeline entries={entries} context={context} today={TODAY} />)
  return screen.getAllByRole('listitem')
}

test('a deleted contact\'s activity is marked "Jane Doe, deleted" in muted text, not linked (concern 2)', () => {
  const [item] = show([
    activity({
      contact: { id: 7, name: 'Jane Doe', deleted: true },
      organization: { id: 3, name: 'Northwind Traders' },
    }),
  ])
  const marker = within(item).getByText('Jane Doe, deleted')
  expect(marker).toHaveClass('muted')
  expect(within(item).queryByRole('link', { name: /Jane Doe/ })).toBeNull()
})

test('follow-ups show their state: overdue with a badge, upcoming, done (spec 2.5)', () => {
  const items = show([
    activity({ id: 1, follow_up_date: '2026-12-11' }),
    activity({ id: 2, follow_up_date: '2026-12-16' }),
    activity({ id: 3, follow_up_date: '2026-12-01', done: true }),
  ])
  expect(within(items[0]).getByText('Overdue')).toHaveClass('badge', 'alert')
  expect(items[0].querySelector('.follow')).toHaveClass('overdue')
  expect(items[1].querySelector('.follow')).toHaveClass('upcoming')
  expect(items[1]).toHaveTextContent('Follow up Dec 16')
  expect(items[2].querySelector('.follow')).toHaveClass('done')
  expect(items[2]).toHaveTextContent('Follow-up done Dec 1')
})

test('Mark done shows only on a follow-up that is not done; Edit and Delete on every activity (R31)', () => {
  const items = show([
    activity({ id: 1, follow_up_date: '2026-12-16' }),
    activity({ id: 2, follow_up_date: '2026-12-01', done: true }),
    activity({ id: 3 }),
  ])
  expect(within(items[0]).getByRole('button', { name: 'Mark done' })).toBeVisible()
  expect(within(items[1]).queryByRole('button', { name: 'Mark done' })).toBeNull()
  expect(within(items[2]).queryByRole('button', { name: 'Mark done' })).toBeNull()
  for (const item of items) {
    expect(within(item).getByRole('button', { name: 'Edit activity' })).toBeVisible()
    expect(within(item).getByRole('button', { name: 'Delete activity' })).toBeVisible()
  }
})

test('stage changes have no actions (R14)', () => {
  const [item] = show([change('proposal', 'negotiation')], 'deal')
  expect(within(item).queryAllByRole('button')).toEqual([])
  expect(item).toHaveTextContent('Moved from Proposal to Negotiation')
})

test('on a contact page, a deal activity is labelled with the deal name (R29)', () => {
  const [item] = show([activity({ deal: { id: 5, name: 'Route planning' } })], 'contact')
  expect(within(item).getByRole('link', { name: 'Route planning' })).toHaveAttribute('href', '/deals/5')
})

test('an empty timeline says so', () => {
  fakeApi()
  renderWithApp(<Timeline entries={[]} context="deal" today={TODAY} />)
  expect(screen.getByText('No activity yet.')).toBeVisible()
})
