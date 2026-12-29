// One stage's column (spec 2.5): tinted panel, header with count and totals,
// and a list that draws only the cards on screen (concern 11), so a column of
// 1,000 Won deals opens as fast as one of ten.
import { useDroppable } from '@dnd-kit/core'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual'
import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type MutableRefObject } from 'react'
import type { Deal } from '../../api/types'
import type { ISODate } from '../../lib/dates'
import { money } from '../../lib/format'
import { stage as stageInfo, type StageKey } from '../../lib/stages'
import { columnCount, type BoardColumn as Column } from './board'
import { DealCard, type DealCardProps } from './DealCard'

const GAP = 8
const CARD_ESTIMATE = 150

/** What the board needs from a column to work out where a dragged card would land. */
export interface ColumnHandle {
  list: HTMLElement | null
  /** Each shown card's top and bottom inside the list, in card order. */
  items: () => { id: number; start: number; end: number }[]
  scrollToIndex: (index: number) => void
}

export type ColumnHandles = MutableRefObject<Map<StageKey, ColumnHandle>>

export interface BoardColumnProps extends Pick<
  DealCardProps,
  'onKeyDown' | 'onOpen' | 'onBlur' | 'onMoveTo' | 'instructionsId'
> {
  column: Column
  searching: boolean
  today: ISODate
  /** The card being moved, anywhere on the board. */
  activeId: number | null
  /** Where the moving card would land in this column, counted without it; null when it isn't over this column. */
  dropIndex: number | null
  handles: ColumnHandles
  /** A card to scroll to and focus, once it shows in this column. `scrollOnly` leaves focus where it is. */
  focus: { id: number; stage: StageKey; scrollOnly?: boolean } | null
  onFocused: () => void
}

export function BoardColumn(props: BoardColumnProps) {
  const { column, searching, today, activeId, dropIndex, handles, focus, onFocused } = props
  const s = stageInfo(column.stage)
  const scroller = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement | null>(null)
  const { setNodeRef } = useDroppable({ id: column.stage })
  const shown = column.shown
  const activeIndex = activeId === null ? -1 : shown.findIndex((d) => d.id === activeId)

  const virtualizer = useVirtualizer({
    count: shown.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => CARD_ESTIMATE,
    getItemKey: (i) => shown[i]!.id,
    gap: GAP,
    overscan: 4,
    // Keep the moving card drawn even when it scrolls out of view.
    rangeExtractor: useCallback(
      (range: Parameters<typeof defaultRangeExtractor>[0]) => {
        const indexes = defaultRangeExtractor(range)
        return activeIndex >= 0 && !indexes.includes(activeIndex)
          ? [...indexes, activeIndex].sort((a, b) => a - b)
          : indexes
      },
      [activeIndex],
    ),
  })

  // Give the board this column's measurements, fresh after every render.
  useLayoutEffect(() => {
    handles.current.set(column.stage, {
      list: list.current,
      items: () =>
        virtualizer.measurementsCache
          .slice(0, shown.length)
          .map((m, i) => ({ id: shown[i]!.id, start: m.start, end: m.end })),
      scrollToIndex: (index) => {
        if (shown.length) virtualizer.scrollToIndex(Math.min(Math.max(index, 0), shown.length - 1), { align: 'auto' })
      },
    })
  })
  useEffect(() => {
    const map = handles.current
    return () => {
      map.delete(column.stage)
    }
  }, [handles, column.stage])

  // Scroll a moved or new card into view and focus it (R50).
  useEffect(() => {
    if (!focus || focus.stage !== column.stage) return
    const index = shown.findIndex((d) => d.id === focus.id)
    if (index < 0) return
    virtualizer.scrollToIndex(index, { align: 'auto' })
    let tries = 0
    let frame = 0
    const attempt = () => {
      const card = list.current?.querySelector<HTMLElement>(`[data-card-id="${focus.id}"]`)
      if (card) {
        if (!focus.scrollOnly) card.focus({ preventScroll: true })
        // Won and Lost can be off to the right of the window.
        card.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        onFocused()
      } else if (tries++ < 10) frame = requestAnimationFrame(attempt)
    }
    frame = requestAnimationFrame(attempt)
    return () => cancelAnimationFrame(frame)
  }, [focus, column.stage, shown, virtualizer, onFocused])

  const items = virtualizer.getVirtualItems()
  const total = virtualizer.getTotalSize()
  const dropLine =
    dropIndex === null
      ? null
      : dropLineTop(virtualizer.measurementsCache.slice(0, shown.length), shown, activeId, dropIndex)

  return (
    <section
      className={dropIndex !== null ? 'col over' : 'col'}
      style={{ '--stage': s.color } as CSSProperties}
      aria-label={s.name}
      data-stage={column.stage}
    >
      <div className="h">
        <h2 className="n">{s.name}</h2>
        <span
          className="cnt mono"
          aria-label={searching ? `${columnCount(column, true)} deals shown` : `${column.all.length} deals`}
        >
          {columnCount(column, searching)}
        </span>
      </div>
      <div className="sum">
        <span className="v mono">{money(column.valueCents)}</span>
        Expected <span className="mono">{money(column.expectedCents)}</span>
      </div>
      <div className="cards" ref={scroller}>
        <div
          className="cards-list"
          ref={(el) => {
            list.current = el
            setNodeRef(el)
          }}
          style={{ height: total }}
        >
          {items.map((item) => {
            const deal = shown[item.index] as Deal
            return (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="card-pos"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <DealCard
                  deal={deal}
                  today={today}
                  faded={deal.id === activeId}
                  instructionsId={props.instructionsId}
                  onKeyDown={props.onKeyDown}
                  onOpen={props.onOpen}
                  onBlur={props.onBlur}
                  onMoveTo={props.onMoveTo}
                />
              </div>
            )
          })}
          {dropLine !== null ? <div className="drop-line" style={{ top: dropLine }} aria-hidden="true" /> : null}
          {shown.length === 0 && dropIndex === null ? (
            <p className="empty">{searching ? 'No matching deals' : 'No deals at this stage'}</p>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/** Where the Cerulean drop line goes: in the gap above the card it lands before, or under the last card. */
function dropLineTop(
  measures: { start: number; end: number }[],
  shown: readonly Deal[],
  activeId: number | null,
  index: number,
): number {
  const others = measures.filter((_, i) => shown[i]!.id !== activeId)
  if (others.length === 0) return 0
  if (index < others.length) return Math.max(others[index]!.start - GAP / 2, 0)
  return others[others.length - 1]!.end + GAP / 2
}
