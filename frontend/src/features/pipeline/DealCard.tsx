// A deal card (R33, spec 2.5): name, organization, value, probability with a
// thin bar in the stage color (open stages only), the main contact, and the
// close date or a Late badge. The ⋯ button beside it opens "Move to…" (R35).
import { useDraggable } from '@dnd-kit/core'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { memo, useRef, type KeyboardEvent } from 'react'
import type { Deal } from '../../api/types'
import { LateBadge } from '../../components/Badge'
import { Icon } from '../../components/Icon'
import type { ISODate } from '../../lib/dates'
import { money, shortDate } from '../../lib/format'
import { stage as stageInfo, STAGES, stageName, type StageKey } from '../../lib/stages'

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

// The card's contents and its menu are memoized on their own: useDraggable
// re-renders the card on every pointer move while anything is dragged.
export const CardBody = memo(function CardBody({ deal, today }: { deal: Deal; today: ISODate }) {
  const s = stageInfo(deal.stage)
  return (
    <>
      <div className="t">{deal.name}</div>
      {deal.organization_name ? <div className="o">{deal.organization_name}</div> : null}
      <div className="row">
        <span className="val mono">{money(deal.value_cents)}</span>
        <span className="mono">{deal.probability}%</span>
      </div>
      {s.open ? (
        <div className="meter" aria-hidden="true">
          <i style={{ width: `${deal.probability}%`, background: s.color }} />
        </div>
      ) : null}
      <div className="row">
        <span className="who">
          {deal.main_contact_name ? (
            <>
              <span className="av" aria-hidden="true">
                {initials(deal.main_contact_name)}
              </span>
              {deal.main_contact_name}
            </>
          ) : null}
        </span>
        <span className="when">
          {deal.late ? <LateBadge /> : null}
          {deal.close_date ? (
            <span className="mono">{shortDate(deal.close_date, today)}</span>
          ) : (
            <span className="nodate">No close date</span>
          )}
        </span>
      </div>
    </>
  )
})

/** What a screen reader says for the card: its name, stage, value and Late mark. */
export const cardLabel = (deal: Deal) =>
  [deal.name, stageName(deal.stage), money(deal.value_cents), deal.late ? 'Late' : null].filter(Boolean).join(', ')

export interface DealCardProps {
  deal: Deal
  today: ISODate
  /** The card is being moved: it fades in place (R34). */
  faded: boolean
  instructionsId: string
  onKeyDown: (deal: Deal, event: KeyboardEvent<HTMLElement>) => void
  onOpen: (deal: Deal) => void
  onBlur: (deal: Deal) => void
  onMoveTo: (deal: Deal, to: StageKey) => void
}

export const DealCard = memo(function DealCard({
  deal,
  today,
  faded,
  instructionsId,
  onKeyDown,
  onOpen,
  onBlur,
  onMoveTo,
}: DealCardProps) {
  const { setNodeRef, listeners } = useDraggable({ id: deal.id })
  return (
    <div className="card-slot">
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a card is read as an article, and its keys are described by instructionsId */}
      <article
        ref={setNodeRef}
        className={faded ? 'card dragging' : 'card'}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the board's keyboard moves start from a focused card (R35)
        tabIndex={0}
        data-card-id={deal.id}
        aria-label={cardLabel(deal)}
        aria-describedby={instructionsId}
        {...listeners}
        onKeyDown={(e) => onKeyDown(deal, e)}
        onClick={() => onOpen(deal)}
        onBlur={() => onBlur(deal)}
      >
        <CardBody deal={deal} today={today} />
      </article>
      <MoveMenu deal={deal} onMoveTo={onMoveTo} />
    </div>
  )
})

/** R35: "Move to…" with the six stages; the current one can't be chosen. */
const MoveMenu = memo(function MoveMenu({ deal, onMoveTo }: { deal: Deal; onMoveTo: DealCardProps['onMoveTo'] }) {
  // When a stage is chosen, the board puts focus on the moved card instead of this button.
  const chosen = useRef(false)
  return (
    // Not modal: a reopen dialog may open straight from a menu item.
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button type="button" className="card-menu" aria-label={`Move ${deal.name} to another stage`}>
          <Icon name="more" size={16} />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="popmenu"
          align="start"
          sideOffset={4}
          onCloseAutoFocus={(e) => {
            if (chosen.current) e.preventDefault()
            chosen.current = false
          }}
        >
          <Menu.Label className="ttl">Move to</Menu.Label>
          {STAGES.map((s) => (
            <Menu.Item
              key={s.key}
              className="item"
              disabled={s.key === deal.stage}
              onSelect={() => {
                chosen.current = true
                onMoveTo(deal, s.key)
              }}
            >
              <span className="dot" style={{ background: s.color }} aria-hidden="true" />
              {s.name}
              {s.key === deal.stage ? <span className="here">current</span> : null}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
})
