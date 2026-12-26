// The board's arithmetic, kept apart from React so it can be tested alone:
// columns and totals (R36), board search (R55), and the optimistic version of
// a move (R34) that mirrors the server's rules in backend/app/services/deals.py.
import type { Deal, DealMoveInput } from '../../api/types'
import type { ISODate } from '../../lib/dates'
import { expectedCents } from '../../lib/format'
import { isLate } from '../../lib/late'
import { isOpenStage, stage as stageInfo, STAGE_KEYS, STAGES, stageName, type StageKey } from '../../lib/stages'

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
export function dropRequest(
  deal: Deal,
  to: StageKey,
  others: readonly Deal[],
  index: number,
  shown: readonly Deal[],
): DealMoveInput | null {
  if (to === deal.stage && shown.findIndex((d) => d.id === deal.id) === index) return null
  if (index < others.length) return { stage: to, after_id: others[index].id }
  if (others.length > 0) return { stage: to, before_id: others[others.length - 1].id }
  return { stage: to }
}

/** The place for a card dropped into `column` (which leaves the card itself out), as the server works it out. */
function dropPosition(column: readonly Deal[], move: DealMoveInput): number {
  const indexOf = (id: number | null | undefined) => (id == null ? -1 : column.findIndex((d) => d.id === id))
  const before = indexOf(move.before_id)
  // The index the card lands at: under `before_id`, above `after_id`, or at the top.
  const at = before >= 0 ? before + 1 : Math.max(indexOf(move.after_id), 0)
  const above = column[at - 1]?.position
  const below = column[at]?.position
  if (above !== undefined && below !== undefined) return (above + below) / 2
  if (above !== undefined) return above + 1
  return below !== undefined ? below - 1 : 1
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

  const moved: Deal = { ...deal, position: dropPosition(column, move) }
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

export interface DropTarget {
  stage: StageKey
  /** Place among the column's shown cards, not counting the moving card. */
  index: number
}

export const sameTarget = (a: DropTarget | null, b: DropTarget | null) => a?.stage === b?.stage && a?.index === b?.index

/** The cards shown in a column, not counting the moving card. */
export const othersIn = (board: Board, stage: StageKey, movingId: number): Deal[] =>
  (board.columns.find((c) => c.stage === stage)?.shown ?? []).filter((d) => d.id !== movingId)

/** "Proposal, position 2 of 5": where a moving card would land. */
export const describeTarget = (board: Board, movingId: number, target: DropTarget) =>
  `${stageName(target.stage)}, position ${target.index + 1} of ${othersIn(board, target.stage, movingId).length + 1}`

/** R35: where an arrow key takes a picked-up card; null for any other key. */
export function arrowTarget(board: Board, movingId: number, from: DropTarget, key: string): DropTarget | null {
  const lastIndex = (stage: StageKey) => othersIn(board, stage, movingId).length
  if (key === 'ArrowUp') return { ...from, index: Math.max(from.index - 1, 0) }
  if (key === 'ArrowDown') return { ...from, index: Math.min(from.index + 1, lastIndex(from.stage)) }
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null
  const stage = STAGE_KEYS[STAGE_KEYS.indexOf(from.stage) + (key === 'ArrowLeft' ? -1 : 1)] ?? from.stage
  return { stage, index: Math.min(from.index, lastIndex(stage)) }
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
