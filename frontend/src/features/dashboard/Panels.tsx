// The dashboard's panels other than the month charts (mockup D): KPI tiles
// (R39), the funnel (R42), the open pipeline bar (R43), follow-ups (R44) and
// recent activity (R45).
import { Link } from 'react-router-dom'
import { useDeals, useMarkDone } from '../../api/hooks'
import type { ActivityEntry, Dashboard, TimelineEntry } from '../../api/types'
import { Badge, OverdueBadge } from '../../components/Badge'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { Sep } from '../../components/Sep'
import { stageChangeText, When } from '../../components/Timeline'
import { toast } from '../../components/Toast'
import { addDaysISO, type ISODate } from '../../lib/dates'
import { money, percent, shortDate, shortMoney } from '../../lib/format'
import { stage, stageName } from '../../lib/stages'
import { ChartPanel, FigureTable } from './Charts'
import { funnelSummary, monthName, movedOn, movedOnRate, pipelineSummary } from './summaries'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

// ---------- KPI tiles (R39) ----------

function Tile({
  label,
  color,
  value,
  children,
}: {
  label: string
  color: string
  value: string
  children: React.ReactNode
}) {
  return (
    <div className="panel kpi">
      <h2 className="label">
        <span className="dot" style={{ background: color }} aria-hidden="true" />
        {label}
      </h2>
      <div className="value mono">{value}</div>
      <div className="cmp">{children}</div>
    </div>
  )
}

export function KpiTiles({ data }: { data: Dashboard }) {
  const k = data.kpis
  const lastMonth = monthName(addDaysISO(`${data.today.slice(0, 7)}-01`, -1).slice(0, 7))
  return (
    <section className="grid kpis" aria-label="Key figures">
      <Tile label="Revenue won this month" color={stage('won').color} value={money(k.revenue_won_this_month_cents)}>
        Last month ({lastMonth}): <b className="mono">{money(k.revenue_won_last_month_cents)}</b>
      </Tile>
      <Tile label="Deals won this month" color={stage('qualified').color} value={String(k.deals_won_this_month)}>
        Last month ({lastMonth}): <b className="mono">{k.deals_won_last_month}</b>
      </Tile>
      <Tile label="Open pipeline" color={stage('negotiation').color} value={money(k.open_pipeline_cents)}>
        <b className="mono">{k.open_deal_count}</b> open {k.open_deal_count === 1 ? 'deal' : 'deals'}
        {k.late_count ? (
          <>
            <Sep />
            <Badge tone="alert">{k.late_count} Late</Badge>
          </>
        ) : null}
      </Tile>
      <Tile label="Expected revenue" color={stage('proposal').color} value={money(k.expected_revenue_cents)}>
        Value × probability of open deals
      </Tile>
    </section>
  )
}

// ---------- Funnel (R42) ----------

export function FunnelPanel({ funnel }: { funnel: Dashboard['funnel'] }) {
  const top = Math.max(...funnel.map((f) => f.value_cents), 1)
  return (
    <ChartPanel
      title="Sales funnel"
      note="Last 12 months"
      summary={funnelSummary(funnel)}
      table={
        <FigureTable
          caption="Deals that reached each stage in the last 12 months"
          columns={['Stage', 'Deals', 'Value', 'Moved on']}
          rows={funnel.map((f, i) => [
            stageName(f.stage),
            f.count,
            money(f.value_cents),
            i === 0 ? '—' : (movedOnRate(f.count, funnel[i - 1]!.count) ?? '—'),
          ])}
        />
      }
    >
      <div className="funnel">
        {funnel.map((f, i) => {
          const s = stage(f.stage)
          return (
            <div key={f.stage}>
              {i > 0 ? <div className="fconv">{movedOn(f.count, funnel[i - 1]!.count)}</div> : null}
              <div className="frow">
                <span className="name">{s.name}</span>
                <div className="track">
                  <div
                    className="bar"
                    style={{
                      width: `${Math.max(28, (f.value_cents / top) * 100)}%`,
                      background: s.color,
                      boxShadow: `inset 0 0 0 1px ${s.edge}`,
                    }}
                  >
                    {/* On a white chip: no ink reaches 4.5:1 on every stage color (R49). */}
                    <span className="chip-label">{plural(f.count, 'deal')}</span>
                  </div>
                </div>
                <span className="val mono">{shortMoney(f.value_cents)}</span>
              </div>
            </div>
          )
        })}
      </div>
      <p className="caption">Value of deals that reached each stage in the last 12 months.</p>
    </ChartPanel>
  )
}

// ---------- Open pipeline (R43) ----------

export function PipelinePanel({ pipeline }: { pipeline: Dashboard['pipeline'] }) {
  const value = pipeline.reduce((sum, p) => sum + p.value_cents, 0)
  const expected = pipeline.reduce((sum, p) => sum + p.expected_cents, 0)
  const count = pipeline.reduce((sum, p) => sum + p.count, 0)
  return (
    <ChartPanel
      title="Open pipeline"
      note={<Link to="/pipeline">Open board →</Link>}
      summary={pipelineSummary(pipeline)}
      table={
        <FigureTable
          caption="Open pipeline by stage"
          columns={['Stage', 'Deals', 'Value', 'Share', 'Expected']}
          rows={pipeline.map((p) => [
            stageName(p.stage),
            p.count,
            money(p.value_cents),
            percent(p.value_cents, value),
            money(p.expected_cents),
          ])}
        />
      }
    >
      <div className="big mono">{money(value)}</div>
      <div className="pipe-sub">
        {plural(count, 'open deal')} · expected revenue <span className="mono">{money(expected)}</span>
      </div>
      <div className="stack">
        {pipeline
          .filter((p) => p.value_cents > 0)
          .map((p) => (
            <Link
              key={p.stage}
              to="/pipeline"
              className="seg"
              style={{
                flex: p.value_cents,
                background: stage(p.stage).color,
                boxShadow: `inset 0 0 0 1px ${stage(p.stage).edge}`,
              }}
              title={`${stageName(p.stage)}: ${money(p.value_cents)}`}
              aria-label={`${stageName(p.stage)}: ${money(p.value_cents)}, open the board`}
            />
          ))}
      </div>
      <ul className="legend">
        {pipeline.map((p) => (
          <li key={p.stage}>
            <Link to="/pipeline" className="item">
              <span
                className="sw"
                style={{ background: stage(p.stage).color, boxShadow: `inset 0 0 0 1px ${stage(p.stage).edge}` }}
              />
              <span>
                <span className="n">{stageName(p.stage)}</span>
                <span className="c">
                  {plural(p.count, 'deal')} · {percent(p.value_cents, value)}
                </span>
              </span>
              <span className="v mono">{money(p.value_cents)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </ChartPanel>
  )
}

// ---------- Follow-ups (R44) ----------

/** What an activity is about: its deal, else its contact, else (a deleted contact's) organization (concern 3). */
function onLink(entry: ActivityEntry) {
  if (entry.deal) return <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
  if (entry.contact && !entry.contact.deleted)
    return <Link to={`/contacts/${entry.contact.id}`}>{entry.contact.name}</Link>
  if (entry.organization) return <Link to={`/organizations/${entry.organization.id}`}>{entry.organization.name}</Link>
  return null
}

function FollowUpItem({ entry, overdue, today }: { entry: ActivityEntry; overdue: boolean; today: ISODate }) {
  const markDone = useMarkDone()
  const on = onLink(entry)
  return (
    <li className="li">
      <span className="ico" aria-hidden="true">
        <Icon name={entry.type} size={16} />
      </span>
      <div>
        <div className="t">{entry.description}</div>
        {on ? <div className="m">on {on}</div> : null}
      </div>
      <div className="r">
        {overdue ? <OverdueBadge /> : null}
        <span className={overdue ? 'mono' : 'mono due-up'}>{shortDate(entry.follow_up_date!, today)}</span>
        <button
          type="button"
          className="btn quiet small"
          aria-label={`Mark done: ${entry.description}`}
          disabled={markDone.isPending}
          onClick={async () => {
            try {
              await markDone.mutateAsync(entry.id)
              toast.info('Marked the follow-up done')
            } catch {
              // The error toast says what went wrong.
            }
          }}
        >
          <Icon name="check" size={14} />
          Mark done
        </button>
      </div>
    </li>
  )
}

export function FollowUpsPanel({ followUps, today }: { followUps: Dashboard['follow_ups']; today: ISODate }) {
  const { overdue, upcoming } = followUps
  return (
    <section className="panel" aria-labelledby="follow-ups-title">
      <div className="head">
        <h2 id="follow-ups-title">Follow-ups</h2>
        <span className="note">Overdue and next 7 days</span>
      </div>
      {overdue.length === 0 && upcoming.length === 0 ? (
        <EmptyState>No follow-ups due this week.</EmptyState>
      ) : (
        <>
          {overdue.length ? (
            <>
              <h3 className="group">Overdue · {overdue.length}</h3>
              <ul className="list" aria-label="Overdue follow-ups">
                {overdue.map((e) => (
                  <FollowUpItem key={e.id} entry={e} overdue today={today} />
                ))}
              </ul>
            </>
          ) : null}
          {upcoming.length ? (
            <>
              <h3 className="group">Upcoming · {upcoming.length}</h3>
              <ul className="list" aria-label="Upcoming follow-ups">
                {upcoming.map((e) => (
                  <FollowUpItem key={e.id} entry={e} overdue={false} today={today} />
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </section>
  )
}

// ---------- Recent activity (R45) ----------

function RecentItem({ entry, dealContacts }: { entry: TimelineEntry; dealContacts: Map<number, string> }) {
  if (entry.kind === 'stage') {
    return (
      <li className="li">
        <span className="ico" aria-hidden="true">
          <span className="sdots">
            {entry.from_stage ? <i style={{ background: stage(entry.from_stage).color }} /> : null}
            <i style={{ background: stage(entry.to_stage).color }} />
          </span>
        </span>
        <div>
          <div className="t">{stageChangeText(entry)}</div>
          <div className="m">
            <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
          </div>
        </div>
        <div className="r">
          <When at={entry.at} />
        </div>
      </li>
    )
  }
  const on = onLink(entry)
  // Who it was with: its own contact, or for an activity logged on a deal, the deal's main contact (concern 13).
  const who = entry.deal
    ? entry.contact
      ? entry.contact.deleted
        ? `${entry.contact.name}, deleted`
        : entry.contact.name
      : (dealContacts.get(entry.deal.id) ?? null)
    : null
  return (
    <li className="li">
      <span className="ico" aria-hidden="true">
        <Icon name={entry.type} size={16} />
      </span>
      <div>
        <div className="t">{entry.description}</div>
        <div className="m">
          {who ? <>{who} · </> : null}
          {on}
        </div>
      </div>
      <div className="r">
        <When at={entry.at} />
      </div>
    </li>
  )
}

export function RecentPanel({ recent }: { recent: Dashboard['recent'] }) {
  // The deals list is already loaded for the search box; it gives each deal's main contact.
  const deals = useDeals()
  const dealContacts = new Map(
    (deals.data ?? []).flatMap((d) => (d.main_contact_name ? [[d.id, d.main_contact_name] as const] : [])),
  )
  return (
    <section className="panel" aria-labelledby="recent-title">
      <div className="head">
        <h2 id="recent-title">Recent activity</h2>
        <span className="note">Latest 10</span>
      </div>
      {recent.length === 0 ? (
        <EmptyState>Nothing has happened yet.</EmptyState>
      ) : (
        <ul className="list">
          {recent.map((e) => (
            <RecentItem key={`${e.kind}-${e.id}`} entry={e} dealContacts={dealContacts} />
          ))}
        </ul>
      )}
    </section>
  )
}
