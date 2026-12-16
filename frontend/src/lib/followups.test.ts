import { describe, expect, test } from 'vitest'
import { followUpState, groupFollowUps } from './followups'

const TODAY = '2026-12-14'
const item = (follow_up_date: string | null, done = false, id = 0) => ({ id, follow_up_date, done })

describe('followUpState at the edges', () => {
  test.each([
    ['2026-12-13', 'overdue'],
    ['2026-12-14', 'upcoming'], // today is upcoming, not overdue
    ['2026-12-21', 'upcoming'], // 7 days from now is the last upcoming day
    ['2026-12-22', 'later'],
  ])('%s is %s', (date, state) => {
    expect(followUpState(item(date), TODAY)).toBe(state)
  })

  test('done wins over the date', () => {
    expect(followUpState(item('2026-12-01', true), TODAY)).toBe('done')
    expect(followUpState(item('2026-12-15', true), TODAY)).toBe('done')
  })

  test('no follow-up date', () => {
    expect(followUpState(item(null), TODAY)).toBe('none')
  })

  test('the week crosses into the next year', () => {
    expect(followUpState(item('2027-01-03'), '2026-12-28')).toBe('upcoming')
    expect(followUpState(item('2027-01-05'), '2026-12-28')).toBe('later')
  })
})

test('groupFollowUps keeps only overdue and upcoming, oldest first', () => {
  const items = [
    item('2026-12-16', false, 1),
    item('2026-12-10', false, 2),
    item('2026-12-12', true, 3), // done
    item('2026-12-14', false, 4),
    item('2026-12-30', false, 5), // later
    item(null, false, 6),
    item('2026-12-11', false, 7),
  ]
  const { overdue, upcoming } = groupFollowUps(items, TODAY)
  expect(overdue.map((i) => i.id)).toEqual([2, 7])
  expect(upcoming.map((i) => i.id)).toEqual([4, 1])
})
