// R51: each chart has a one-line text summary, read before the chart, and a
// table of the same numbers. These build the words from the API's figures.
import { format } from 'date-fns'
import type { Dashboard } from '../../api/types'
import { money, percent } from '../../lib/format'
import { stageName } from '../../lib/stages'

type Month = Dashboard['monthly'][number]

/** "2026-12" → December 2026, Dec, D. */
const monthDate = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1)
export const monthName = (month: string) => format(monthDate(month), 'MMMM')
export const monthLong = (month: string) => format(monthDate(month), 'MMMM yyyy')
export const monthShort = (month: string) => format(monthDate(month), 'MMM')
export const monthLetter = (month: string) => format(monthDate(month), 'MMMMM')

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The first month with the highest (or lowest) value. */
function extreme(months: readonly Month[], key: 'revenue_cents' | 'deals_won', pick: 'max' | 'min'): Month {
  return months.reduce((best, m) => ((pick === 'max' ? m[key] > best[key] : m[key] < best[key]) ? m : best))
}

export function revenueTotal(months: readonly Month[]) {
  return months.reduce((sum, m) => sum + m.revenue_cents, 0)
}

export function revenueSummary(months: readonly Month[]): string {
  if (months.length === 0) return 'No revenue data.'
  const total = revenueTotal(months)
  if (total === 0) return 'No deals were won in the last 12 months.'
  const high = extreme(months, 'revenue_cents', 'max')
  const low = extreme(months, 'revenue_cents', 'min')
  const current = months[months.length - 1]!
  return (
    `${money(total)} won over the last 12 months. ` +
    `Highest in ${monthLong(high.month)} (${money(high.revenue_cents)}), lowest in ${monthLong(low.month)} (${money(low.revenue_cents)}). ` +
    `${monthName(current.month)} so far: ${money(current.revenue_cents)}.`
  )
}

export function dealsWonSummary(months: readonly Month[]): string {
  const total = months.reduce((sum, m) => sum + m.deals_won, 0)
  if (total === 0) return 'No deals were won in the last 12 months.'
  const high = extreme(months, 'deals_won', 'max')
  const current = months[months.length - 1]!
  return (
    `${plural(total, 'deal')} won over the last 12 months. ` +
    `The most in ${monthLong(high.month)} (${high.deals_won}). ${monthName(current.month)} so far: ${current.deals_won}.`
  )
}

export function funnelSummary(funnel: Dashboard['funnel']): string {
  const first = funnel[0]
  const last = funnel[funnel.length - 1]
  if (!first || !last || funnel.every((f) => f.count === 0)) return 'No deals moved in the last 12 months.'
  return (
    `In the last 12 months, ${plural(first.count, 'deal')} (${money(first.value_cents)}) reached ${stageName(first.stage)} ` +
    `and ${last.count} (${money(last.value_cents)}) reached ${stageName(last.stage)}.`
  )
}

export function pipelineSummary(pipeline: Dashboard['pipeline']): string {
  const total = pipeline.reduce((sum, p) => sum + p.value_cents, 0)
  const count = pipeline.reduce((sum, p) => sum + p.count, 0)
  if (count === 0) return 'There are no open deals.'
  const top = pipeline.reduce((best, p) => (p.value_cents > best.value_cents ? p : best))
  return (
    `${money(total)} in ${plural(count, 'open deal')}. ` +
    `The most is at ${stageName(top.stage)}: ${money(top.value_cents)} (${percent(top.value_cents, total)}).`
  )
}

/**
 * The rate between two funnel steps. Null when more deals reached this step than
 * the one before: some passed the earlier stage before the 12 months began, so
 * a rate would be over 100% and mean nothing.
 */
export const movedOnRate = (count: number, previous: number) => (count > previous ? null : percent(count, previous))

/** As the mockup words it: "82% of deals moved on". */
export function movedOn(count: number, previous: number): string {
  const rate = movedOnRate(count, previous)
  return rate === null ? 'Includes deals from before this period' : `${rate} of deals moved on`
}
