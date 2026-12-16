// Badges and stage labels. Late and Overdue are never shown by color alone:
// the badge always says the word (spec 2.6).
import type { ReactNode } from 'react'
import type { ContactStatus } from '../api/types'
import { stage, type StageKey } from '../lib/stages'

export type BadgeTone = 'plain' | 'alert' | 'info' | ContactStatus

export function Badge({ tone = 'plain', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={tone === 'plain' ? 'badge' : `badge ${tone}`}>{children}</span>
}

export const LateBadge = () => <Badge tone="alert">Late</Badge>
export const OverdueBadge = () => <Badge tone="alert">Overdue</Badge>

const STATUS_NAMES: Record<ContactStatus, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' }
export const statusName = (status: ContactStatus) => STATUS_NAMES[status]

export const StatusBadge = ({ status }: { status: ContactStatus }) => <Badge tone={status}>{statusName(status)}</Badge>

export const StageDot = ({ stageKey }: { stageKey: StageKey }) => (
  <span className="stage-dot" style={{ background: stage(stageKey).color }} aria-hidden="true" />
)

export const StageLabel = ({ stageKey }: { stageKey: StageKey }) => (
  <span className="stage-label">
    <StageDot stageKey={stageKey} />
    {stage(stageKey).name}
  </span>
)

/** "None" in muted text, for an empty organization or main contact (R27). */
export const None = () => <span className="none muted">None</span>
