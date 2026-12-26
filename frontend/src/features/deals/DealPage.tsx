// R30: details (a late deal is marked), a stage control, a timeline with the
// stage changes, and the "Stage history" table. R31: Log activity.
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDeal, useDealHistory, useDealTimeline, useMoveDeal } from '../../api/hooks'
import type { Deal } from '../../api/types'
import { ActivityForm } from '../../components/ActivityForm'
import { LateBadge, StageDot } from '../../components/Badge'
import { Icon } from '../../components/Icon'
import { NotFound } from '../../components/NotFound'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { Details, Facts, RecordColumns, Section, useRecordId } from '../../components/RecordLayout'
import { Timeline } from '../../components/Timeline'
import { toast } from '../../components/Toast'
import { expectedCents, formatDate, formatDateTime, money } from '../../lib/format'
import { isOpenStage, STAGES, stageName, type StageKey } from '../../lib/stages'
import { DeleteDealDialog } from '../deletes/DeleteDialogs'
import { moveMessage } from '../pipeline/board'
import { DealForm } from './DealForm'
import { ReopenDialog, type ReopenRequest } from './ReopenDialog'

export function DealPage() {
  const id = useRecordId()
  // The key starts a fresh page for each record: without it, a form left open would save onto the next one.
  return id === null ? <NotFound /> : <DealById key={id} id={id} />
}

function DealById({ id }: { id: number }) {
  return <QueryState query={useDeal(id)}>{(deal) => <DealView deal={deal} />}</QueryState>
}

/** The close date, with the Late badge (R12), or a muted "No close date" (concern 1). */
export function CloseDate({ deal }: { deal: Pick<Deal, 'close_date' | 'late'> }) {
  if (!deal.close_date) return <span className="muted">No close date</span>
  return (
    <span className="date-cell">
      <span className="mono">{formatDate(deal.close_date)}</span>
      {deal.late ? <LateBadge /> : null}
    </span>
  )
}

/** Six stage buttons; the current one is pressed. Choosing another moves the deal (R14). */
function StageControl({ deal }: { deal: Deal }) {
  const move = useMoveDeal()
  const [reopen, setReopen] = useState<ReopenRequest | null>(null)
  const current = useRef<HTMLButtonElement | null>(null)

  async function moveTo(stage: StageKey, confirm?: { newCloseDate: string | null }) {
    const from = deal.stage
    await move.mutateAsync({
      id: deal.id,
      data: { stage, confirm_reopen: confirm ? true : undefined, new_close_date: confirm?.newCloseDate ?? null },
    })
    toast.info(moveMessage(deal.name, from, stage))
  }

  function choose(stage: StageKey) {
    if (stage === deal.stage || move.isPending) return
    if (!isOpenStage(deal.stage) && isOpenStage(stage)) {
      setReopen({ dealName: deal.name, from: deal.stage, to: stage })
      return
    }
    void moveTo(stage).catch(() => undefined)
  }

  return (
    <>
      <div className="stage-control" role="group" aria-label="Stage">
        {STAGES.map((s) => (
          <button
            key={s.key}
            ref={s.key === deal.stage ? current : undefined}
            type="button"
            aria-pressed={s.key === deal.stage}
            // Not `disabled`, which would drop keyboard focus (R47); choose() ignores presses while saving.
            aria-disabled={move.isPending || undefined}
            onClick={() => choose(s.key)}
          >
            <StageDot stageKey={s.key} />
            {s.name}
          </button>
        ))}
      </div>
      <ReopenDialog
        request={reopen}
        returnFocusTo={current}
        onCancel={() => setReopen(null)}
        onConfirm={async (newCloseDate) => {
          const to = reopen!.to
          try {
            await moveTo(to, { newCloseDate })
            setReopen(null)
          } catch {
            // The toast says what went wrong; the dialog stays so the user can retry or cancel.
          }
        }}
      />
    </>
  )
}

function StageHistory({ dealId }: { dealId: number }) {
  const history = useDealHistory(dealId)
  return (
    <Section title="Stage history">
      <QueryState query={history}>
        {(rows) => (
          <table className="history">
            <thead>
              <tr>
                <th scope="col">From</th>
                <th scope="col">To</th>
                <th scope="col" className="num">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.from_stage ? stageName(r.from_stage) : <span className="muted">Added</span>}</td>
                  <td>{stageName(r.to_stage)}</td>
                  <td className="num mono">{formatDateTime(r.changed_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </QueryState>
    </Section>
  )
}

function DealView({ deal }: { deal: Deal }) {
  const navigate = useNavigate()
  const timeline = useDealTimeline(deal.id)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [logging, setLogging] = useState(false)
  const org =
    deal.organization_id && deal.organization_name ? (
      <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
    ) : null
  const contact =
    deal.main_contact_id && deal.main_contact_name ? (
      <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
    ) : null

  return (
    <>
      <PageHeader
        title={
          <span className="title-with-badge">
            {deal.name}
            {deal.late ? <LateBadge /> : null}
          </span>
        }
        tabTitle={deal.name}
        sub={
          <Facts>
            {[
              org,
              contact,
              <span key="v" className="mono">
                {money(deal.value_cents)}
              </span>,
            ]}
          </Facts>
        }
        actions={
          <>
            <button type="button" className="btn quiet" aria-label="Edit deal" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button type="button" className="btn quiet" aria-label="Delete deal" onClick={() => setDeleting(true)}>
              Delete
            </button>
            <button type="button" className="btn primary" onClick={() => setLogging(true)}>
              <Icon name="note" size={16} />
              Log activity
            </button>
          </>
        }
      />
      <StageControl deal={deal} />
      <RecordColumns
        left={
          <>
            <Section title="Details">
              <Details
                items={[
                  { label: 'Organization', value: org },
                  { label: 'Main contact', value: contact },
                  { label: 'Stage', value: stageName(deal.stage) },
                  { label: 'Value', value: money(deal.value_cents), mono: true },
                  { label: 'Probability', value: `${deal.probability}%`, mono: true },
                  {
                    label: 'Expected revenue',
                    value: money(expectedCents(deal.value_cents, deal.probability)),
                    mono: true,
                  },
                  { label: 'Close date', value: <CloseDate deal={deal} /> },
                ]}
              />
            </Section>
            <StageHistory dealId={deal.id} />
          </>
        }
        right={
          <Section title="Timeline" note="Newest first">
            <QueryState query={timeline}>{(entries) => <Timeline entries={entries} context="deal" />}</QueryState>
          </Section>
        }
      />
      <DealForm open={editing} onOpenChange={setEditing} deal={deal} />
      <ActivityForm open={logging} onOpenChange={setLogging} target={{ deal_id: deal.id }} />
      <DeleteDealDialog
        target={deleting ? deal : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/deals')}
      />
    </>
  )
}
