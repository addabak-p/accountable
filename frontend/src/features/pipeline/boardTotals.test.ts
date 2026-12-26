import { describe, expect, it } from 'vitest'
import type { Deal } from '../../api/types'
import { applyMove, buildBoard, columnCount, dropRequest, matchesSearch, moveMessage, neighbourCard } from './board'

const TODAY = '2026-12-16'
let nextId = 1

function deal(over: Partial<Deal>): Deal {
  const id = over.id ?? nextId++
  return {
    id,
    name: `Deal ${id}`,
    stage: 'new',
    value_cents: 100_00,
    probability: 5,
    close_date: null,
    position: id,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    late: false,
    created_at: '2026-01-01T09:00:00',
    updated_at: '2026-01-01T09:00:00',
    ...over,
  }
}

const sample = (): Deal[] => [
  deal({
    id: 1,
    name: 'Warehouse scanners',
    organization_name: 'Halden Logistics',
    main_contact_name: 'Priya Nair',
    value_cents: 8_500_00,
    probability: 5,
    position: 1,
  }),
  deal({
    id: 2,
    name: 'Menu boards',
    organization_name: 'Pinecrest Foods',
    value_cents: 9_000_00,
    probability: 5,
    position: 2,
  }),
  deal({
    id: 3,
    name: 'Route planning',
    stage: 'proposal',
    organization_name: 'Halden Logistics',
    value_cents: 28_500_00,
    probability: 20,
    close_date: '2026-12-11',
    late: true,
    position: 1,
  }),
  deal({
    id: 4,
    name: 'Payroll integration',
    stage: 'won',
    value_cents: 28_500_00,
    probability: 100,
    close_date: '2026-11-02',
    position: 1,
  }),
  deal({
    id: 5,
    name: 'Lost cause',
    stage: 'lost',
    value_cents: 5_000_00,
    probability: 0,
    close_date: '2026-10-02',
    position: 1,
  }),
  deal({
    id: 6,
    name: 'Data audit',
    organization_name: 'Corvid Analytics',
    value_cents: 15_500_00,
    probability: 5,
    position: 3,
  }),
]

const column = (deals: Deal[], stage: Deal['stage'], search = '') =>
  buildBoard(deals, search).columns.find((c) => c.stage === stage)!

describe('buildBoard (R36)', () => {
  it('has the six columns in order, with cards in position order', () => {
    const board = buildBoard([
      deal({ id: 10, position: 5 }),
      deal({ id: 11, position: 2 }),
      deal({ id: 12, position: 2 }),
    ])
    expect(board.columns.map((c) => c.stage)).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'])
    expect(board.columns[0].all.map((d) => d.id)).toEqual([11, 12, 10])
  })

  it('totals each column and the open pipeline', () => {
    const board = buildBoard(sample())
    const newCol = board.columns[0]
    expect(newCol.all).toHaveLength(3)
    expect(newCol.valueCents).toBe(33_000_00)
    expect(newCol.expectedCents).toBe(1_650_00)
    expect(column(sample(), 'won').expectedCents).toBe(28_500_00)
    expect(column(sample(), 'lost').expectedCents).toBe(0)
    // Open pipeline counts New to Negotiation only.
    expect(board.openValueCents).toBe(33_000_00 + 28_500_00)
    expect(board.expectedCents).toBe(1_650_00 + 5_700_00)
    expect(board.lateCount).toBe(1)
    expect(board.total).toBe(6)
  })

  it('updates the totals after a move', () => {
    const moved = applyMove(sample(), 1, { stage: 'proposal' }, TODAY)
    const board = buildBoard(moved)
    expect(board.columns[0].all).toHaveLength(2)
    expect(board.columns[0].valueCents).toBe(24_500_00)
    const proposal = board.columns[2]
    expect(proposal.all.map((d) => d.id)).toEqual([1, 3])
    expect(proposal.valueCents).toBe(37_000_00)
    // The probability follows the new stage (R11): 20% of 8,500 + 20% of 28,500.
    expect(proposal.expectedCents).toBe(1_700_00 + 5_700_00)
    expect(board.openValueCents).toBe(61_500_00)
    expect(board.expectedCents).toBe(1_650_00 - 425_00 + 1_700_00 + 5_700_00)
  })

  it('counts a won deal out of the open pipeline', () => {
    const board = buildBoard(applyMove(sample(), 3, { stage: 'won' }, TODAY))
    expect(board.openValueCents).toBe(33_000_00)
    expect(board.lateCount).toBe(0)
    expect(column(applyMove(sample(), 3, { stage: 'won' }, TODAY), 'won').valueCents).toBe(57_000_00)
  })
})

describe('board search (R55)', () => {
  it('matches name, organization or main contact, ignoring case', () => {
    const [scanners] = sample()
    expect(matchesSearch(scanners, 'SCANNERS')).toBe(true)
    expect(matchesSearch(scanners, 'halden')).toBe(true)
    expect(matchesSearch(scanners, 'priya')).toBe(true)
    expect(matchesSearch(scanners, 'menu')).toBe(false)
    expect(matchesSearch(scanners, '   ')).toBe(true)
  })

  it('filters the cards but keeps the totals for all deals', () => {
    const board = buildBoard(sample(), 'halden')
    expect(board.shownCount).toBe(2)
    expect(board.total).toBe(6)
    expect(board.columns[0].shown.map((d) => d.id)).toEqual([1])
    expect(board.columns[0].valueCents).toBe(33_000_00)
    expect(board.openValueCents).toBe(61_500_00)
    expect(board.columns[4].shown).toEqual([])
  })

  it('says "n of m" only while searching', () => {
    expect(columnCount(column(sample(), 'new', 'halden'), true)).toBe('1 of 3')
    expect(columnCount(column(sample(), 'new'), false)).toBe('3')
  })

  it('keeps totals right after moving a filtered card', () => {
    const moved = applyMove(sample(), 1, { stage: 'qualified' }, TODAY)
    const board = buildBoard(moved, 'halden')
    expect(board.columns[1].shown.map((d) => d.id)).toEqual([1])
    expect(board.columns[1].valueCents).toBe(8_500_00)
    expect(board.columns[0].valueCents).toBe(24_500_00)
    expect(columnCount(board.columns[0], true)).toBe('0 of 2')
  })
})

describe('applyMove (R34, optimistic)', () => {
  it('places a card between neighbours, at the top or at the bottom', () => {
    const deals = sample()
    const order = (ds: Deal[]) => column(ds, 'new').all.map((d) => d.id)
    expect(order(applyMove(deals, 6, { stage: 'new', after_id: 2 }, TODAY))).toEqual([1, 6, 2])
    expect(order(applyMove(deals, 6, { stage: 'new', before_id: 1 }, TODAY))).toEqual([1, 6, 2])
    expect(order(applyMove(deals, 6, { stage: 'new' }, TODAY))).toEqual([6, 1, 2])
    expect(order(applyMove(deals, 1, { stage: 'new', before_id: 6 }, TODAY))).toEqual([2, 6, 1])
  })

  it('a move within a column keeps the stage and probability', () => {
    const moved = applyMove(sample(), 6, { stage: 'new' }, TODAY).find((d) => d.id === 6)!
    expect(moved.stage).toBe('new')
    expect(moved.probability).toBe(5)
  })

  it('closing sets the close date to today and clears Late', () => {
    const moved = applyMove(sample(), 3, { stage: 'lost' }, TODAY).find((d) => d.id === 3)!
    expect(moved).toMatchObject({ stage: 'lost', probability: 0, close_date: TODAY, late: false })
  })

  it('reopening uses the new close date, or none', () => {
    const withDate = applyMove(
      sample(),
      4,
      { stage: 'proposal', confirm_reopen: true, new_close_date: '2027-02-01' },
      TODAY,
    )
    expect(withDate.find((d) => d.id === 4)).toMatchObject({
      stage: 'proposal',
      probability: 20,
      close_date: '2027-02-01',
      late: false,
    })
    const without = applyMove(sample(), 4, { stage: 'new', confirm_reopen: true }, TODAY)
    expect(without.find((d) => d.id === 4)!.close_date).toBeNull()
  })

  it('marks a card Late when it lands in an open column past its close date', () => {
    const deals = [deal({ id: 30, stage: 'new', close_date: '2026-12-01', late: true })]
    const moved = applyMove(deals, 30, { stage: 'qualified' }, TODAY)[0]
    expect(moved.late).toBe(true)
  })
})

describe('dropRequest', () => {
  const deals = sample()
  const newCol = column(deals, 'new')
  const scanners = deals[0]
  const others = newCol.shown.filter((d) => d.id !== scanners.id)

  it('is null when the card would land where it is', () => {
    expect(dropRequest(scanners, 'new', others, 0, newCol.shown)).toBeNull()
  })

  it('names the card below the drop point, or the one above at the end', () => {
    expect(dropRequest(scanners, 'new', others, 1, newCol.shown)).toEqual({ stage: 'new', after_id: 6 })
    expect(dropRequest(scanners, 'new', others, 2, newCol.shown)).toEqual({ stage: 'new', before_id: 6 })
  })

  it('sends no neighbour for an empty column', () => {
    expect(dropRequest(scanners, 'negotiation', [], 0, [])).toEqual({ stage: 'negotiation' })
  })
})

describe('moveMessage', () => {
  it('says what happened', () => {
    expect(moveMessage('Route planning', 'proposal', 'negotiation')).toBe(
      'Moved Route planning from Proposal to Negotiation',
    )
    expect(moveMessage('Payroll integration', 'won', 'proposal')).toBe(
      'Reopened Payroll integration from Won to Proposal',
    )
    expect(moveMessage('Data audit', 'new', 'new')).toBe('Moved Data audit within New')
  })
})

describe('neighbourCard (R35)', () => {
  const go = (from: number, key: string, search = '') => {
    const deals = sample()
    return (
      neighbourCard(
        buildBoard(deals, search),
        deals.find((d) => d.id === from)!,
        key,
      )?.id ?? null
    )
  }

  it('goes up and down within the column, and stops at its ends', () => {
    expect(go(1, 'ArrowDown')).toBe(2)
    expect(go(2, 'ArrowUp')).toBe(1)
    expect(go(1, 'ArrowUp')).toBeNull()
    expect(go(6, 'ArrowDown')).toBeNull()
  })

  it('goes left and right past empty columns, to the same place or the last card', () => {
    expect(go(6, 'ArrowRight')).toBe(3) // Qualified is empty; Proposal has one card
    expect(go(3, 'ArrowRight')).toBe(4)
    expect(go(3, 'ArrowLeft')).toBe(1)
    expect(go(1, 'ArrowLeft')).toBeNull()
    expect(go(5, 'ArrowRight')).toBeNull()
  })

  it('goes only to cards the search shows', () => {
    expect(go(1, 'ArrowDown', 'halden')).toBeNull()
    expect(go(1, 'ArrowRight', 'halden')).toBe(3)
  })
})
