// Timelines on the organization, contact and deal pages (R28–R31, spec 2.5).
// Newest first, as the API sends them. Activities have Edit, Delete and, with
// a follow-up that isn't done, Mark done. Stage changes show smaller, with
// the two stage dots, and can't be changed (R14).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDeleteActivity, useMarkDone } from '../api/hooks'
import type { ActivityEntry, StageEntry, TimelineEntry } from '../api/types'
import { todayISO } from '../lib/dates'
import { followUpState } from '../lib/followups'
import { formatDateTime, relativeTime, shortDate } from '../lib/format'
import { isOpenStage, stage, stageName } from '../lib/stages'
import { ActivityForm, type EditableActivity } from './ActivityForm'
import { OverdueBadge } from './Badge'
import { Sep } from './Sep'
import { ConfirmDialog } from './ConfirmDialog'
import { EmptyState } from './EmptyState'
import { Icon } from './Icon'
import { toast } from './Toast'

/** Which page the timeline is on: it decides what each entry links to. */
export type TimelineContext = 'organization' | 'contact' | 'deal'

/** "Added at Proposal", "Moved from Proposal to Negotiation", "Reopened: moved from Won to Proposal". */
export function stageChangeText(entry: Pick<StageEntry, 'from_stage' | 'to_stage'>): string {
  const { from_stage: from, to_stage: to } = entry
  if (from === null) return `Added at ${stageName(to)}`
  const route = `from ${stageName(from)} to ${stageName(to)}`
  return !isOpenStage(from) && isOpenStage(to) ? `Reopened: moved ${route}` : `Moved ${route}`
}

const typeName = { note: 'Note', call: 'Call', email: 'Email' } as const

export function Timeline({
  entries,
  context,
  today = todayISO(),
}: {
  entries: TimelineEntry[]
  context: TimelineContext
  today?: string
}) {
  const [editing, setEditing] = useState<EditableActivity | null>(null)
  const [deleting, setDeleting] = useState<ActivityEntry | null>(null)
  const remove = useDeleteActivity()

  if (entries.length === 0) return <EmptyState>No activity yet.</EmptyState>

  return (
    <>
      <ol className="timeline">
        {entries.map((entry) =>
          entry.kind === 'stage' ? (
            <StageItem key={`s${entry.id}`} entry={entry} context={context} />
          ) : (
            <ActivityItem
              key={`a${entry.id}`}
              entry={entry}
              context={context}
              today={today}
              onEdit={() =>
                setEditing({
                  id: entry.id,
                  type: entry.type,
                  description: entry.description,
                  at: entry.at,
                  follow_up_date: entry.follow_up_date,
                  done: entry.done,
                  contact_id: entry.contact?.id ?? null,
                  deal_id: entry.deal?.id ?? null,
                })
              }
              onDelete={() => setDeleting(entry)}
            />
          ),
        )}
      </ol>
      <ActivityForm open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} activity={editing} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this activity?"
        lines={deleting ? [`“${clip(deleting.description)}” will be removed from every timeline.`] : []}
        confirmLabel="Delete activity"
        danger
        onConfirm={async () => {
          await remove.mutateAsync(deleting!.id)
          toast.info('Deleted the activity')
        }}
      />
    </>
  )
}

const clip = (text: string, max = 80) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

export function When({ at }: { at: string }) {
  return (
    <time className="when" dateTime={at} title={formatDateTime(at)}>
      {relativeTime(at)}
    </time>
  )
}

function StageItem({ entry, context }: { entry: StageEntry; context: TimelineContext }) {
  return (
    <li className="tl-item tl-stage">
      <span className="tl-icon" aria-hidden="true">
        <span className="sdots">
          {entry.from_stage ? <i style={{ background: stage(entry.from_stage).color }} /> : null}
          <i style={{ background: stage(entry.to_stage).color }} />
        </span>
      </span>
      <div className="tl-body">
        <div className="tl-text">{stageChangeText(entry)}</div>
        {context !== 'deal' ? (
          <div className="tl-meta">
            <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
          </div>
        ) : null}
      </div>
      <When at={entry.at} />
    </li>
  )
}

function ActivityItem({
  entry,
  context,
  today,
  onEdit,
  onDelete,
}: {
  entry: ActivityEntry
  context: TimelineContext
  today: string
  onEdit: () => void
  onDelete: () => void
}) {
  const markDone = useMarkDone()
  const state = followUpState(entry, today)
  const links = []
  if (entry.contact && context !== 'contact') {
    links.push(
      entry.contact.deleted ? (
        <span key="c" className="muted">
          {entry.contact.name}, deleted
        </span>
      ) : (
        <Link key="c" to={`/contacts/${entry.contact.id}`}>
          {entry.contact.name}
        </Link>
      ),
    )
  }
  if (entry.deal && context !== 'deal') {
    links.push(
      <Link key="d" to={`/deals/${entry.deal.id}`}>
        {entry.deal.name}
      </Link>,
    )
  }

  return (
    <li className="tl-item">
      <span className="tl-icon" aria-hidden="true">
        <Icon name={entry.type} size={16} />
      </span>
      <div className="tl-body">
        <div className="tl-text">
          <span className="visually-hidden">{typeName[entry.type]}: </span>
          {entry.description}
        </div>
        <div className="tl-meta">
          {links.map((l, i) => (
            <span key={i}>
              {i > 0 ? ' · ' : null}
              {l}
            </span>
          ))}
          {entry.follow_up_date ? (
            <span className={`follow ${state}`}>
              {links.length ? <Sep /> : null}
              {state === 'overdue' ? <OverdueBadge /> : null}
              {state === 'done' ? 'Follow-up done ' : 'Follow up '}
              <span className="mono">{shortDate(entry.follow_up_date, today)}</span>
            </span>
          ) : null}
        </div>
        <div className="tl-actions">
          {entry.follow_up_date && !entry.done ? (
            <button
              type="button"
              className="btn quiet small"
              disabled={markDone.isPending}
              onClick={async () => {
                await markDone.mutateAsync(entry.id).catch(() => undefined)
              }}
            >
              <Icon name="check" size={14} />
              Mark done
            </button>
          ) : null}
          <button type="button" className="btn plain small" aria-label="Edit activity" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="btn plain small" aria-label="Delete activity" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
      <When at={entry.at} />
    </li>
  )
}
