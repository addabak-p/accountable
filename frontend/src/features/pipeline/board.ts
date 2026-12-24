// The board's arithmetic, kept apart from React so it can be tested alone:
// columns and totals (R36), board search (R55), and the optimistic version of
// a move (R34) that mirrors the server's rules in backend/app/services/deals.py.
import type { Deal, DealMoveInput } from '../../api/types'
import type { ISODate } from '../../lib/dates'
import { expectedCents } from '../../lib/format'
import { isLate } from '../../lib/late'
import { isOpenStage, stage as stageInfo, STAGES, type StageKey } from '../../lib/stages'

export interface BoardColumn {
  stage: StageKey
  /** Every deal at this stage, in card order. Totals use these. */
  all: Deal[]
  /** The cards that match the search, in card order. */
  shown: Deal[]
  valueCents: number
  expectedCents: number
}

export interface Board {
  columns: BoardColumn[]
  openValueCents: number
  expectedCents: number
  lateCount: number
  total: number
  shownCount: number
}

/** R55: the deal name, organization or main contact contains the search, ignoring case. */
export function matchesSearch(deal: Deal, search: string): boolean {
  const q = search.trim().toLowerCase()
  if (!q) return true
  return [deal.name, deal.organization_name, deal.main_contact_name].some((t) => t?.toLowerCase().includes(q))
}

/** Card order inside a column: position, then id, as the server sorts. */
const byPosition = (a: Deal, b: Deal) => a.position - b.position || a.id - b.id

const sumValue = (deals: Deal[]) => deals.reduce((s, d) => s + d.value_cents, 0)
const sumExpected = (deals: Deal[]) => deals.reduce((s, d) => s + expectedCents(d.value_cents, d.probability), 0)

/** R36, R55: columns, their totals and the header figures. Totals always cover all deals. */
export function buildBoard(deals: readonly Deal[], search = ''): Board {
  const columns = STAGES.map((s) => {
    const all = deals.filter((d) => d.stage === s.key).sort(byPosition)
    const shown = all.filter((d) => matchesSearch(d, search))
    return { stage: s.key, all, shown, valueCents: sumValue(all), expectedCents: sumExpected(all) }
  })
  const open = deals.filter((d) => isOpenStage(d.stage))
  return {
    columns,
    openValueCents: sumValue(open),
    expectedCents: sumExpected(open),
    lateCount: deals.filter((d) => d.late).length,
    total: deals.length,
    shownCount: columns.reduce((n, c) => n + c.shown.length, 0),
  }
}

/** "3 of 8" while searching, "8" otherwise (R55). */
export const columnCount = (column: BoardColumn, searching: boolean) =>
  searching ? `${column.shown.length} of ${column.all.length}` : String(column.all.length)

export const isReopen = (from: StageKey, to: StageKey) => !isOpenStage(from) && isOpenStage(to)

/**
 * The move request for dropping `deal` at `index` among the cards shown in
 * the `to` column, not counting the deal itself. Only one neighbour is sent:
 * while searching, the cards shown next to each other may have hidden cards
 * between them, and the server finds the other neighbour itself. Returns null
 * when the card would land where it already is.
 */
export function dropRequest(deal: Deal, to: StageKey, others: readonly Deal[], index: number, shown: readonly Deal[]): DealMoveInput | null {
  if (to === deal.stage && shown.findIndex((d) => d.id === deal.id) === index) return null
  if (index < others.length) return { stage: to, after_id: others[index].id }
  if (others.length > 0) return { stage: to, before_id: others[others.length - 1].id }
  return { stage: to }
}

/**
 * The board as it will be once the server has saved `move`: the new stage,
 * place, probability, close date and Late mark. The server's answer replaces
 * it when the deals are fetched again.
 */
export function applyMove(deals: readonly Deal[], dealId: number, move: DealMoveInput, today: ISODate): Deal[] {
  const deal = deals.find((d) => d.id === dealId)
  if (!deal) return [...deals]
  const column = deals.filter((d) => d.stage === move.stage && d.id !== dealId).sort(byPosition)
  const indexOf = (id: number | null | undefined) => (id == null ? -1 : column.findIndex((d) => d.id === id))

  let above: number | null = null
  let below: number | null = null
  if (indexOf(move.before_id) >= 0) {
    const i = indexOf(move.before_id)
    above = column[i].position
    below = column[i + 1]?.position ?? null
  } else if (indexOf(move.after_id) >= 0) {
    const i = indexOf(move.after_id)
    above = column[i - 1]?.position ?? null
    below = column[i].position
  } else {
    below = column[0]?.position ?? null
  }
  const position = above !== null && below !== null ? (above + below) / 2 : above !== null ? above + 1 : below !== null ? below - 1 : 1

  const moved: Deal = { ...deal, position }
  if (move.stage !== deal.stage) {
    moved.stage = move.stage
    moved.probability = stageInfo(move.stage).probability
    if (!isOpenStage(move.stage)) moved.close_date = today
    else if (isReopen(deal.stage, move.stage)) moved.close_date = move.new_close_date ?? null
  }
  moved.late = isLate(moved, today)
  return deals.map((d) => (d.id === dealId ? moved : d))
}

/** What the toast says after a move (spec 2.5). */
export function moveMessage(name: string, from: StageKey, to: StageKey): string {
  if (from === to) return `Moved ${name} within ${stageInfo(to).name}`
  const verb = isReopen(from, to) ? 'Reopened' : 'Moved'
  return `${verb} ${name} from ${stageInfo(from).name} to ${stageInfo(to).name}`
}

/**
 * R35: the card an arrow key goes to. Up and Down stay in the column; Left and
 * Right go to the next column that shows a card, at the same place or its last card.
 */
export function neighbourCard(board: Board, from: Deal, key: string): Deal | null {
  const { columns } = board
  const at = columns.findIndex((c) => c.stage === from.stage)
  const index = columns[at]?.shown.findIndex((d) => d.id === from.id) ?? -1
  if (index < 0) return null
  if (key === 'ArrowUp') return columns[at]!.shown[index - 1] ?? null
  if (key === 'ArrowDown') return columns[at]!.shown[index + 1] ?? null
  const step = key === 'ArrowLeft' ? -1 : 1
  for (let i = at + step; i >= 0 && i < columns.length; i += step) {
    const { shown } = columns[i]!
    if (shown.length > 0) return shown[Math.min(index, shown.length - 1)]!
  }
  return null
}
