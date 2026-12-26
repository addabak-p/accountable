import { describe, expect, it } from 'vitest'
import type { Contact, Deal, OrganizationRow } from '../../api/types'
import { highlight, searchAll } from './search'
import {
  dealsWonSummary,
  funnelSummary,
  monthLetter,
  monthShort,
  movedOn,
  pipelineSummary,
  revenueSummary,
} from './summaries'

const stamp = { created_at: '2026-01-01T09:00:00', updated_at: '2026-01-01T09:00:00' }

const deal = (id: number, name: string, organization_name: string | null, over: Partial<Deal> = {}): Deal => ({
  id,
  name,
  stage: 'proposal',
  value_cents: 28_500_00,
  probability: 20,
  close_date: null,
  position: id,
  organization_id: organization_name ? 1 : null,
  organization_name,
  main_contact_id: null,
  main_contact_name: null,
  late: false,
  ...stamp,
  ...over,
})

const org = (id: number, name: string, contact_count = 1, open_deal_count = 2): OrganizationRow => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count,
  open_deal_count,
  ...stamp,
})

const contact = (id: number, name: string, organization_name: string | null, email: string | null): Contact => ({
  id,
  name,
  email,
  phone: null,
  job_title: null,
  status: 'lead',
  organization_id: null,
  organization_name,
  ...stamp,
})

const data = {
  deals: [
    deal(1, 'Warehouse scanners', 'Halden Logistics', { stage: 'new', value_cents: 8_500_00 }),
    deal(2, 'Route planning', 'Halden Logistics'),
    deal(3, 'Depot cameras', 'Halden Logistics'),
    deal(4, 'Handheld scanners', 'Halden Logistics'),
    deal(5, 'Fifth Halden deal', 'Halden Logistics'),
    deal(6, 'Menu boards', 'Pinecrest Foods'),
  ],
  organizations: [
    org(1, 'Halden Logistics'),
    org(2, 'Pinecrest Foods', 3, 0),
    org(3, 'Shalden'),
    org(4, 'Halverson'),
    org(5, 'Halcyon'),
  ],
  contacts: [
    contact(1, 'Priya Nair', 'Halden Logistics', 'priya.nair@haldenlogistics.com'),
    contact(2, 'Marcus Lee', 'Pinecrest Foods', 'marcus@pinecrest.example'),
    contact(3, 'No Org Person', null, null),
  ],
}

describe('dashboard search (R54)', () => {
  it('finds nothing for a blank query', () => {
    expect(searchAll('  ', data)).toEqual([])
  })

  it('groups deals (4), organizations (3) and contacts (3), with context lines', () => {
    const groups = searchAll('HAL', data)
    expect(groups.map((g) => g.title)).toEqual(['Deals', 'Organizations', 'Contacts'])
    const [deals, orgs, people] = groups
    expect(deals!.results).toHaveLength(4)
    // A name match ranks above a match on the organization only.
    expect(deals!.results[0]).toMatchObject({
      name: 'Fifth Halden deal',
      sub: 'Halden Logistics · Proposal',
      right: 'US$28,500',
      to: '/deals/5',
    })
    expect(deals!.results[1]).toMatchObject({
      name: 'Warehouse scanners',
      sub: 'Halden Logistics · New',
      right: 'US$8,500',
    })
    // Names starting with the query come first; "Shalden" only contains it.
    expect(orgs!.results.map((r) => r.name)).toEqual(['Halden Logistics', 'Halverson', 'Halcyon'])
    expect(orgs!.results[0]!.sub).toBe('1 contact · 2 open deals')
    expect(people!.results).toEqual([
      {
        kind: 'contact',
        id: 1,
        name: 'Priya Nair',
        sub: 'Halden Logistics · priya.nair@haldenlogistics.com',
        to: '/contacts/1',
      },
    ])
  })

  it('matches contact emails and leaves out empty groups', () => {
    const groups = searchAll('pinecrest.example', data)
    expect(groups.map((g) => g.title)).toEqual(['Contacts'])
    expect(searchAll('zzz', data)).toEqual([])
  })

  it('splits text around the first match, ignoring case', () => {
    expect(highlight('Halden Logistics', 'LOG')).toEqual({ before: 'Halden ', match: 'Log', after: 'istics' })
    expect(highlight('Halden Logistics', 'xyz')).toBeNull()
  })
})

const months = [
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
  '2026-12',
].map((month, i) => ({
  month,
  revenue_cents: [18_500, 24_000, 41_200, 0, 22_000, 48_000, 39_000, 51_000, 44_000, 78_500, 58_200, 46_500][i]! * 100,
  deals_won: [1, 1, 2, 0, 1, 2, 2, 2, 2, 3, 2, 2][i]!,
}))

describe('chart summaries (R51)', () => {
  it('labels months', () => {
    expect(monthShort('2026-12')).toBe('Dec')
    expect(monthLetter('2026-03')).toBe('M')
  })

  it('summarises revenue and deals won', () => {
    expect(revenueSummary(months)).toBe(
      'US$470,900 won over the last 12 months. Highest in October 2026 (US$78,500), lowest in April 2026 (US$0). December so far: US$46,500.',
    )
    expect(dealsWonSummary(months)).toBe(
      '20 deals won over the last 12 months. The most in October 2026 (3). December so far: 2.',
    )
    const none = months.map((m) => ({ ...m, revenue_cents: 0, deals_won: 0 }))
    expect(revenueSummary(none)).toBe('No deals were won in the last 12 months.')
    expect(dealsWonSummary(none)).toBe('No deals were won in the last 12 months.')
  })

  it('summarises the funnel and the open pipeline', () => {
    const funnel = [
      { stage: 'new' as const, count: 50, value_cents: 104_000_000 },
      { stage: 'won' as const, count: 22, value_cents: 50_440_000 },
    ]
    expect(funnelSummary(funnel)).toBe(
      'In the last 12 months, 50 deals (US$1,040,000) reached New and 22 (US$504,400) reached Won.',
    )
    expect(movedOn(41, 50)).toBe('82% of deals moved on')
    // More than the step before: some passed it over a year ago, so there's no rate over 100%.
    expect(movedOn(3, 2)).toBe('Includes deals from before this period')
    expect(funnelSummary([{ ...funnel[0]!, count: 0, value_cents: 0 }, funnel[1]!])).toContain(
      '22 (US$504,400) reached Won',
    )
    expect(funnelSummary(funnel.map((f) => ({ ...f, count: 0, value_cents: 0 })))).toBe(
      'No deals moved in the last 12 months.',
    )
    const pipeline = [
      { stage: 'new' as const, count: 8, value_cents: 9_600_000, expected_cents: 480_000 },
      { stage: 'proposal' as const, count: 6, value_cents: 18_700_000, expected_cents: 3_740_000 },
    ]
    expect(pipelineSummary(pipeline)).toBe('US$283,000 in 14 open deals. The most is at Proposal: US$187,000 (66%).')
    expect(pipelineSummary([])).toBe('There are no open deals.')
  })
})
