// Dates come from the API as "YYYY-MM-DD" (dates) or "YYYY-MM-DDTHH:MM:SS"
// (local times, no zone). Both are read as local time, matching the server.
import { addDays, format, parseISO } from 'date-fns'

export type ISODate = string

export const toISODate = (d: Date): ISODate => format(d, 'yyyy-MM-dd')

/** Today in this computer's local time, as "YYYY-MM-DD". */
export const todayISO = (now: Date = new Date()): ISODate => toISODate(now)

export const addDaysISO = (iso: ISODate, days: number): ISODate => toISODate(addDays(parseISO(iso), days))

export const parseLocal = (iso: string): Date => parseISO(iso)
