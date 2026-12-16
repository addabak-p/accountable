import { describe, expect, test } from 'vitest'
import {
  expectedCents,
  formatDate,
  formatDateTime,
  longDate,
  money,
  percent,
  relativeTime,
  shortDate,
  shortMoney,
} from './format'

describe('money', () => {
  test('whole dollars with the currency', () => {
    expect(money(4_850_000)).toBe('US$48,500')
    expect(money(0)).toBe('US$0')
    expect(money(59_030_000)).toBe('US$590,300')
  })
  test('cents only when there are some', () => {
    expect(money(4_850_050)).toBe('US$48,500.50')
    expect(money(5)).toBe('US$0.05')
  })
})

describe('shortMoney', () => {
  test.each([
    [4_850_000, 'US$48.5K'],
    [120_000_000, 'US$1.2M'],
    [104_200_000, 'US$1.04M'],
    [91_850_000, 'US$918.5K'],
    [80_200_000, 'US$802K'],
    [8_000_000, 'US$80K'],
    [95_000, 'US$950'],
    [0, 'US$0'],
  ])('%i cents is %s', (cents, text) => {
    expect(shortMoney(cents)).toBe(text)
  })
  test('rounds up across the unit boundary instead of showing 1000K', () => {
    expect(shortMoney(99_999_900)).toBe('US$1M')
    expect(shortMoney(99_995_000)).toBe('US$1M')
    expect(shortMoney(99_994_000)).toBe('US$999.9K')
    expect(shortMoney(99_990)).toBe('US$1K')
    expect(shortMoney(99_940)).toBe('US$999')
  })
})

test('expected revenue rounds like the server', () => {
  expect(expectedCents(1_000_000, 40)).toBe(400_000)
  expect(expectedCents(333, 5)).toBe(17)
})

test('percent', () => {
  expect(percent(1, 4)).toBe('25%')
  expect(percent(0, 0)).toBe('0%')
})

describe('dates', () => {
  test('full and long dates', () => {
    expect(formatDate('2026-12-14')).toBe('Dec 14, 2026')
    expect(longDate('2026-12-14')).toBe('Monday, December 14')
    expect(formatDateTime('2026-12-14T14:24:00')).toBe('Dec 14, 2026, 2:24 PM')
  })
  test('short date leaves out the current year only', () => {
    expect(shortDate('2026-12-10', '2026-12-14')).toBe('Dec 10')
    expect(shortDate('2027-01-08', '2026-12-14')).toBe('Jan 8, 2027')
  })
  test('date-only strings are read as local dates, not UTC', () => {
    // new Date('2026-01-01') would be Dec 31 in time zones west of UTC.
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026')
  })
})

describe('relativeTime', () => {
  const now = new Date(2026, 11, 14, 15, 0, 0)
  test.each([
    ['2026-12-14T14:59:40', 'Just now'],
    ['2026-12-14T14:59:00', '1 minute ago'],
    ['2026-12-14T14:35:00', '25 minutes ago'],
    ['2026-12-14T14:00:00', '1 hour ago'],
    ['2026-12-14T12:00:00', '3 hours ago'],
    ['2026-12-13T23:50:00', 'Yesterday'],
    ['2026-12-11T09:00:00', '3 days ago'],
    ['2026-12-01T09:00:00', 'Dec 1'],
    ['2025-11-30T09:00:00', 'Nov 30, 2025'],
    ['2026-12-14T18:00:00', 'Later today'],
    ['2026-12-15T09:00:00', 'Tomorrow'],
  ])('%s is %s', (iso, text) => {
    expect(relativeTime(iso, now)).toBe(text)
  })
})
