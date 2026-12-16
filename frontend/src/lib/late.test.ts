import { expect, test } from 'vitest'
import { isLate } from './late'
import type { StageKey } from './stages'

const TODAY = '2026-12-14'
const deal = (stage: StageKey, close_date: string | null) => ({ stage, close_date })

test('an open deal whose close date is before today is late', () => {
  expect(isLate(deal('proposal', '2026-12-13'), TODAY)).toBe(true)
  expect(isLate(deal('new', '2025-01-01'), TODAY)).toBe(true)
})

test('a close date of today is not late yet', () => {
  expect(isLate(deal('negotiation', TODAY), TODAY)).toBe(false)
  expect(isLate(deal('negotiation', '2026-12-15'), TODAY)).toBe(false)
})

test('won and lost deals are never late', () => {
  expect(isLate(deal('won', '2026-01-01'), TODAY)).toBe(false)
  expect(isLate(deal('lost', '2026-01-01'), TODAY)).toBe(false)
})

test('a deal with no close date is never late', () => {
  expect(isLate(deal('qualified', null), TODAY)).toBe(false)
})

test('dates compare as dates across months and years', () => {
  expect(isLate(deal('new', '2026-11-30'), '2026-12-01')).toBe(true)
  expect(isLate(deal('new', '2026-12-31'), '2027-01-01')).toBe(true)
  expect(isLate(deal('new', '2027-01-01'), '2026-12-31')).toBe(false)
})
