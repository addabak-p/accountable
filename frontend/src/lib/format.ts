// Money, number and date formatting. Money is stored in cents and always
// shows its currency (spec 2.7): US$48,500, or US$48.5K / US$1.2M when short.
import { differenceInCalendarDays, differenceInMinutes, format } from 'date-fns'
import { parseLocal, type ISODate } from './dates'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const withCents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** US$48,500 (cents are shown only when there are some: US$48,500.50). */
export function money(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  const text = abs % 100 === 0 ? whole.format(abs / 100) : withCents.format(abs / 100)
  return `${sign}US$${text}`
}

const trim = (n: number, digits: number) => n.toFixed(digits).replace(/\.?0+$/, '')

/** US$950, US$48.5K, US$1.2M, US$1.04M: for chart axes and tight spaces. */
export function shortMoney(cents: number): string {
  const dollars = Math.round(cents) / 100
  const sign = dollars < 0 ? '-' : ''
  const abs = Math.abs(dollars)
  // The thresholds are where the next unit down would round up to 1000:
  // K shows one decimal (999,950 would read 1000K), dollars show none.
  if (abs >= 999_950) return `${sign}US$${trim(abs / 1e6, 2)}M`
  if (abs >= 999.5) return `${sign}US$${trim(abs / 1e3, 1)}K`
  return `${sign}US$${whole.format(abs)}`
}

/** Expected revenue of one deal, in cents: value × probability, rounded like the server. */
export const expectedCents = (valueCents: number, probability: number) =>
  Math.round((valueCents * probability) / 100)

export const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%')

/** Dec 14, 2026 */
export const formatDate = (iso: ISODate) => format(parseLocal(iso), 'MMM d, yyyy')

/** Dec 14 in the current year, Dec 14, 2027 otherwise. */
export function shortDate(iso: ISODate, today: ISODate): string {
  const d = parseLocal(iso)
  return d.getFullYear() === parseLocal(today).getFullYear() ? format(d, 'MMM d') : format(d, 'MMM d, yyyy')
}

/** Monday, December 14: the dashboard's date line. */
export const longDate = (iso: ISODate) => format(parseLocal(iso), 'EEEE, MMMM d')

/** Dec 14, 2026, 2:24 PM: the exact time shown on hover. */
export const formatDateTime = (iso: string) => format(parseLocal(iso), 'MMM d, yyyy, h:mm a')

/** "Just now", "5 minutes ago", "2 hours ago", "Yesterday", "3 days ago", then the date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = parseLocal(iso)
  const minutes = differenceInMinutes(now, then)
  const days = differenceInCalendarDays(now, then)
  if (minutes < 0) {
    // Logged for later today or a future day.
    if (days === 0) return 'Later today'
    if (days === -1) return 'Tomorrow'
    return format(then, 'MMM d, yyyy')
  }
  if (minutes < 1) return 'Just now'
  if (days === 0) {
    if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
    const hours = Math.floor(minutes / 60)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return format(then, then.getFullYear() === now.getFullYear() ? 'MMM d' : 'MMM d, yyyy')
}
