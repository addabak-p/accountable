// The pipeline board (R32–R38, R55; mockup D: docs/mockups/d-pipeline.html).
//
// Moving a card, three ways, all ending in the same `startMove`:
// - mouse: dnd-kit picks the card up after 5px, a lifted copy follows the
//   pointer, the card fades in place, and the drop point is worked out from
//   the pointer and the column's card measurements (so it works with the
//   virtualized lists);
// - keyboard: the arrow keys go from card to card; Space picks up the focused card, the arrow keys move the drop
//   line, Space drops and Escape cancels (R35);
// - the card's ⋯ "Move to…" menu, which puts it at the top of the column.
// Taking a Won or Lost card to an open column asks first (R15). The move
// shows at once and rolls back if the save fails (useBoardMove).
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type CollisionDetection, type DragStartEvent } from '@dnd-kit/core'
import type { UseQueryResult } from '@tanstack/react-query'
import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDeals } from '../../api/hooks'
import type { Deal, DealMoveInput } from '../../api/types'
import { LateBadge } from '../../components/Badge'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { toast } from '../../components/Toast'
import { todayISO } from '../../lib/dates'
import { money } from '../../lib/format'
import { hasModifier, useArrowStart, useSlashToSearch } from '../../lib/keyboard'
import { STAGE_KEYS, stageName, type StageKey } from '../../lib/stages'
import { DealForm } from '../deals/DealForm'
import { ReopenDialog } from '../deals/ReopenDialog'
import { buildBoard, dropRequest, neighbourCard, isReopen, moveMessage, type Board } from './board'
import { BoardColumn, type ColumnHandle } from './BoardColumn'
import { CardBody } from './DealCard'
import { useBoardMove } from './useBoardMove'

const HINT = 'Drag a card to change its stage. Keyboard: arrow keys choose a card, Space picks it up, Enter opens it.'

export function PipelinePage() {
  return (
    <div className="board-page">
      <Pipeline query={useDeals()} />
    </div>
  )
}

const NO_DEALS: Deal[] = []

interface DropTarget {
  stage: StageKey
  /** Place among the column's shown cards, not counting the moving card. */
  index: number
}

interface Drag {
  id: number
  mode: 'pointer' | 'keyboard'
  target: DropTarget | null
}

const sameTarget = (a: DropTarget | null, b: DropTarget | null) => a?.stage === b?.stage && a?.index === b?.index

/** The title and Add deal show straight away; the figures and the board once the deals have loaded. */
function Pipeline({ query }: { query: UseQueryResult<Deal[]> }) {
  const deals = query.data ?? NO_DEALS
  const navigate = useNavigate()
  // mutateAsync keeps its identity across renders; the mutation result object doesn't.
  const { mutateAsync: saveMove } = useBoardMove()
  const today = todayISO()
  const instructionsId = useId()
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [reopen, setReopen] = useState<{ deal: Deal; data: DealMoveInput } | null>(null)
  const [focus, setFocus] = useState<{ id: number; stage: StageKey; scrollOnly?: boolean } | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const searching = search.trim() !== ''
  const board = useMemo(() => buildBoard(deals, search), [deals, search])
  const handles = useRef(new Map<StageKey, ColumnHandle>())
  const pointer = useRef<{ x: number; y: number } | null>(null)

  // Handlers given to every card are kept stable (cards are memoized), so they read the latest state from refs.
  const latest = useRef({ board, drag })
  latest.current = { board, drag }

  const othersIn = (b: Board, stage: StageKey, id: number) => b.columns.find((c) => c.stage === stage)!.shown.filter((d) => d.id !== id)

  // ---------- Saving a move ----------

  const commit = useCallback(
    async (deal: Deal, data: DealMoveInput) => {
      setFocus({ id: deal.id, stage: data.stage })
      try {
        await saveMove({ id: deal.id, data })
        toast.info(moveMessage(deal.name, deal.stage, data.stage))
      } catch {
        // Rolled back, and the error toast is showing: keep focus on the card where it is again.
        setFocus({ id: deal.id, stage: deal.stage })
      }
    },
    [saveMove],
  )

  const startMove = useCallback(
    (deal: Deal, data: DealMoveInput | null) => {
      if (!data) {
        setFocus({ id: deal.id, stage: deal.stage })
        return
      }
      if (isReopen(deal.stage, data.stage)) setReopen({ deal, data })
      else void commit(deal, data)
    },
    [commit],
  )

  const dropAt = useCallback(
    (deal: Deal, target: DropTarget) => {
      const b = latest.current.board
      const column = b.columns.find((c) => c.stage === target.stage)!
      startMove(deal, dropRequest(deal, target.stage, othersIn(b, target.stage, deal.id), target.index, column.shown))
    },
    [startMove],
  )

  const moveTo = useCallback((deal: Deal, to: StageKey) => startMove(deal, { stage: to }), [startMove])

  // ---------- Mouse ----------

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  // The column under the pointer is the one whose left-right span holds it,
  // so the header and the empty space under the cards count too.
  const collision: CollisionDetection = useCallback(({ droppableContainers, droppableRects, pointerCoordinates }) => {
    pointer.current = pointerCoordinates
    if (!pointerCoordinates) return []
    for (const container of droppableContainers) {
      const rect = droppableRects.get(container.id)
      if (rect && pointerCoordinates.x >= rect.left && pointerCoordinates.x <= rect.right) {
        return [{ id: container.id, data: { droppableContainer: container, value: 0 } }]
      }
    }
    return []
  }, [])

  /** Where the dragged card would land, from the pointer and the columns as they are on screen now. */
  const pointerTarget = useCallback((id: number): DropTarget | null => {
    const p = pointer.current
    if (!p) return null
    for (const [stage, handle] of handles.current) {
      const col = handle.list?.closest('.col')
      if (!handle.list || !col) continue
      const rect = col.getBoundingClientRect()
      if (p.x < rect.left || p.x > rect.right) continue
      const y = p.y - handle.list.getBoundingClientRect().top
      const others = handle.items().filter((i) => i.id !== id)
      const index = others.findIndex((i) => y < (i.start + i.end) / 2)
      return { stage, index: index < 0 ? others.length : index }
    }
    return null
  }, [])

  const updatePointerTarget = () =>
    setDrag((d) => {
      if (!d || d.mode !== 'pointer') return d
      const target = pointerTarget(d.id)
      return sameTarget(target, d.target) ? d : { ...d, target }
    })

  function onDragStart(event: DragStartEvent) {
    setDrag({ id: Number(event.active.id), mode: 'pointer', target: null })
  }

  function onDragEnd() {
    const current = latest.current.drag
    setDrag(null)
    if (!current) return
    const deal = deals.find((d) => d.id === current.id)
    const target = pointerTarget(current.id)
    if (deal && target) dropAt(deal, target)
  }

  // ---------- Keyboard (R35) ----------

  const announce = (text: string) => setAnnouncement(text)
  const describe = (b: Board, id: number, t: DropTarget) =>
    `${stageName(t.stage)}, position ${t.index + 1} of ${othersIn(b, t.stage, id).length + 1}`

  const onCardKeyDown = useCallback(
    (deal: Deal, event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget || hasModifier(event)) return
      // A held key repeats: without this, Space would pick the card up and drop it over and over.
      if (event.repeat && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault()
        return
      }
      const { board: b, drag: d } = latest.current
      if (d && d.mode === 'pointer') return

      if (!d) {
        if (event.key === ' ') {
          event.preventDefault()
          const column = b.columns.find((c) => c.stage === deal.stage)!
          const target = { stage: deal.stage, index: column.shown.findIndex((x) => x.id === deal.id) }
          setDrag({ id: deal.id, mode: 'keyboard', target })
          announce(
            `Picked up ${deal.name}. ${describe(b, deal.id, target)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
          )
        } else if (event.key === 'Enter') {
          event.preventDefault()
          navigate(`/deals/${deal.id}`)
        } else if (event.key.startsWith('Arrow')) {
          event.preventDefault()
          const next = neighbourCard(b, deal, event.key)
          if (next) setFocus({ id: next.id, stage: next.stage })
        }
        return
      }
      if (d.id !== deal.id || !d.target) return

      const t = d.target
      let next: DropTarget | null = null
      switch (event.key) {
        case 'ArrowUp':
          next = { ...t, index: Math.max(t.index - 1, 0) }
          break
        case 'ArrowDown':
          next = { ...t, index: Math.min(t.index + 1, othersIn(b, t.stage, deal.id).length) }
          break
        case 'ArrowLeft':
        case 'ArrowRight': {
          const at = STAGE_KEYS.indexOf(t.stage) + (event.key === 'ArrowLeft' ? -1 : 1)
          const stage = STAGE_KEYS[Math.min(Math.max(at, 0), STAGE_KEYS.length - 1)]!
          next = { stage, index: Math.min(t.index, othersIn(b, stage, deal.id).length) }
          break
        }
        case ' ':
        case 'Enter':
          event.preventDefault()
          setDrag(null)
          dropAt(deal, t)
          return
        case 'Escape':
          event.preventDefault()
          setDrag(null)
          announce(`Move cancelled. ${deal.name} is back in ${stageName(deal.stage)}.`)
          return
        default:
          return
      }
      event.preventDefault()
      if (!sameTarget(next, t)) {
        setDrag({ ...d, target: next })
        const handle = handles.current.get(next.stage)
        handle?.scrollToIndex(next.index)
        handle?.list?.closest('.col')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        announce(describe(b, deal.id, next))
      }
    },
    [dropAt, navigate],
  )

  // Tabbing or clicking away while a card is picked up puts it down where it was.
  const onCardBlur = useCallback((deal: Deal) => {
    const d = latest.current.drag
    if (d && d.mode === 'keyboard' && d.id === deal.id) {
      setDrag(null)
      announce(`Move cancelled. ${deal.name} is back in ${stageName(deal.stage)}.`)
    }
  }, [])

  const onOpen = useCallback((deal: Deal) => navigate(`/deals/${deal.id}`), [navigate])
  const onFocused = useCallback(() => setFocus(null), [])

  // The reopen dialog gives focus back to the card, wherever it is by then.
  const reopenId = useRef<number | null>(null)
  if (reopen) reopenId.current = reopen.deal.id
  const reopenFocus = useMemo(
    () => ({
      get current() {
        return reopenId.current === null ? null : document.querySelector<HTMLElement>(`[data-card-id="${reopenId.current}"]`)
      },
    }),
    [],
  )

  const searchRef = useRef<HTMLInputElement>(null)
  useSlashToSearch(searchRef)
  useArrowStart(() => {
    const first = board.columns.find((c) => c.shown.length > 0)?.shown[0]
    if (first) setFocus({ id: first.id, stage: first.stage })
  })

  const active = drag ? (deals.find((d) => d.id === drag.id) ?? null) : null

  return (
    <>
      <PageHeader
        title="Pipeline"
        sub={HINT}
        actions={
          <div className="summary">
            {query.data ? (
              <>
                <div className="s">
                  <div className="l">Open pipeline</div>
                  <div className="v mono" data-testid="open-pipeline">
                    {money(board.openValueCents)}
                  </div>
                </div>
                <div className="s">
                  <div className="l">Expected revenue</div>
                  <div className="v mono" data-testid="expected-revenue">
                    {money(board.expectedCents)}
                  </div>
                </div>
              </>
            ) : null}
            <button type="button" className="btn primary" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} />
              Add deal
            </button>
          </div>
        }
      />
      <QueryState query={query}>
        {() => (
          <>
            <div className="toolbar">
              <label className="search">
                <Icon name="search" size={16} />
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="Search deals, organizations, contacts"
                  aria-label="Search the board"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <kbd aria-hidden="true">/</kbd>
              </label>
              <span className="chip">
                <LateBadge />
                {board.lateCount === 1 ? '1 deal past its close date' : `${board.lateCount} deals past their close date`}
              </span>
              <span className="hint" role="status">
                {searching ? `Showing ${board.shownCount} of ${board.total} deals` : ''}
              </span>
            </div>

            {/* The same for people who can see: the live region below reads it out. */}
            {active && drag?.mode === 'keyboard' && drag.target ? (
              <div className="moving" aria-hidden="true">
                <b>Moving {active.name}:</b> {describe(board, active.id, drag.target)}. Arrow keys move it, Space drops it, Escape cancels.
              </div>
            ) : null}

            <p id={instructionsId} className="visually-hidden">
              The arrow keys go to other cards. Press Enter to open the deal. Press Space to pick the card up, the arrow keys to move it, Space to drop it and Escape to
              cancel.
            </p>
            <div className="visually-hidden" role="status" aria-live="assertive">
              {announcement}
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={collision}
              autoScroll={{ threshold: { x: 0.08, y: 0.15 } }}
              onDragStart={onDragStart}
              onDragMove={updatePointerTarget}
              onDragOver={updatePointerTarget}
              onDragEnd={onDragEnd}
              onDragCancel={() => setDrag(null)}
              accessibility={{
                announcements: {
                  onDragStart: ({ active: a }) => `Picked up ${deals.find((d) => d.id === Number(a.id))?.name ?? 'the card'}.`,
                  onDragOver: ({ over }) => (over ? `Over ${stageName(over.id as StageKey)}.` : undefined),
                  onDragEnd: () => undefined,
                  onDragCancel: () => 'Move cancelled.',
                },
                screenReaderInstructions: { draggable: '' },
              }}
            >
              <div className="board">
                {board.columns.map((column) => (
                  <BoardColumn
                    key={column.stage}
                    column={column}
                    searching={searching}
                    today={today}
                    activeId={drag?.id ?? null}
                    dropIndex={drag?.target?.stage === column.stage ? drag.target.index : null}
                    handles={handles}
                    focus={focus}
                    onFocused={onFocused}
                    instructionsId={instructionsId}
                    onKeyDown={onCardKeyDown}
                    onOpen={onOpen}
                    onBlur={onCardBlur}
                    onMoveTo={moveTo}
                  />
                ))}
              </div>
              <DragOverlay dropAnimation={null}>
                {active && drag?.mode === 'pointer' ? (
                  <div className="card lifted">
                    <CardBody deal={active} today={today} />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </>
        )}
      </QueryState>

      {/* The new card is scrolled into view; focus goes back to Add deal as the dialog closes (R50). */}
      <DealForm open={adding} onOpenChange={setAdding} onSaved={(saved) => setFocus({ id: saved.id, stage: saved.stage, scrollOnly: true })} />
      <ReopenDialog
        request={reopen ? { dealName: reopen.deal.name, from: reopen.deal.stage, to: reopen.data.stage } : null}
        returnFocusTo={reopenFocus}
        onCancel={() => setReopen(null)}
        onConfirm={(newCloseDate) => {
          const r = reopen!
          setReopen(null)
          void commit(r.deal, { ...r.data, confirm_reopen: true, new_close_date: newCloseDate })
        }}
      />
    </>
  )
}
