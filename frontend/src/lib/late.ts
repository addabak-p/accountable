// R12: a deal is late when its stage is open, it has a close date, and that
// date is before today. The server sends `late` on every deal; the board
// uses this to recompute it straight after a move, before the server answers.
import type { ISODate } from './dates'
import { isOpenStage, type StageKey } from './stages'

export interface LateCheck {
  stage: StageKey
  close_date: ISODate | null
}

// "YYYY-MM-DD" strings sort in date order, so a string compare is exact.
export const isLate = (deal: LateCheck, today: ISODate): boolean =>
  isOpenStage(deal.stage) && deal.close_date !== null && deal.close_date < today
