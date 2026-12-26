// R44 and the timeline colors (spec 2.5): a follow-up that isn't done is
// overdue before today and upcoming from today to 7 days from now.
import { addDaysISO, type ISODate } from './dates'

export const UPCOMING_DAYS = 7

export type FollowUpState = 'none' | 'done' | 'overdue' | 'upcoming' | 'later'

export interface FollowUpLike {
  follow_up_date: ISODate | null
  done: boolean
}

export function followUpState(item: FollowUpLike, today: ISODate): FollowUpState {
  if (item.follow_up_date === null) return 'none'
  if (item.done) return 'done'
  if (item.follow_up_date < today) return 'overdue'
  if (item.follow_up_date <= addDaysISO(today, UPCOMING_DAYS)) return 'upcoming'
  return 'later'
}

/** The dashboard's two lists, each oldest due date first. Done and later items are left out. */
export function groupFollowUps<T extends FollowUpLike>(
  items: readonly T[],
  today: ISODate,
): { overdue: T[]; upcoming: T[] } {
  const overdue: T[] = []
  const upcoming: T[] = []
  for (const item of items) {
    const state = followUpState(item, today)
    if (state === 'overdue') overdue.push(item)
    else if (state === 'upcoming') upcoming.push(item)
  }
  const byDate = (a: T, b: T) =>
    a.follow_up_date! < b.follow_up_date! ? -1 : a.follow_up_date! > b.follow_up_date! ? 1 : 0
  return { overdue: overdue.sort(byDate), upcoming: upcoming.sort(byDate) }
}
