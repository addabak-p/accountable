// The dashboard (R39–R46, R51, R54; mockup D: docs/mockups/d-dashboard.html).
// Every figure comes from GET /dashboard, worked out by the server from live
// data. Saves anywhere refresh it (api/hooks.ts), so a won deal or a new
// follow-up shows the next time the dashboard is on screen (R46).
import { useState } from 'react'
import { useDashboard } from '../../api/hooks'
import type { Dashboard } from '../../api/types'
import { ActivityForm } from '../../components/ActivityForm'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { todayISO } from '../../lib/dates'
import { longDate, money } from '../../lib/format'
import { DealForm } from '../deals/DealForm'
import { ChartPanel, DealsWonChart, FigureTable, RevenueChart } from './Charts'
import { GlobalSearch } from './GlobalSearch'
import { FollowUpsPanel, FunnelPanel, KpiTiles, PipelinePanel, RecentPanel } from './Panels'
import { dealsWonSummary, monthLong, revenueSummary, revenueTotal } from './summaries'

export function DashboardPage() {
  const dashboard = useDashboard()
  const [logging, setLogging] = useState(false)
  const [adding, setAdding] = useState(false)
  // The server's today, once known, so the date and the figures agree.
  const today = dashboard.data?.today ?? todayISO()

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={<span className="serif">{longDate(today)}</span>}
        actions={
          <>
            <GlobalSearch />
            <button type="button" className="btn quiet" onClick={() => setLogging(true)}>
              <Icon name="note" size={16} />
              Log activity
            </button>
            <button type="button" className="btn primary" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} />
              Add deal
            </button>
          </>
        }
      />
      <QueryState query={dashboard}>{(data) => <Figures data={data} />}</QueryState>
      <ActivityForm open={logging} onOpenChange={setLogging} />
      <DealForm open={adding} onOpenChange={setAdding} />
    </>
  )
}

function Figures({ data }: { data: Dashboard }) {
  const monthRows = (key: 'revenue_cents' | 'deals_won') =>
    data.monthly.map((m) => [monthLong(m.month), key === 'revenue_cents' ? money(m.revenue_cents) : m.deals_won])
  return (
    <>
      <KpiTiles data={data} />
      <div className="grid row2">
        <ChartPanel
          title="Revenue won"
          note={
            <>
              Last 12 months · <span className="mono">{money(revenueTotal(data.monthly))}</span>
            </>
          }
          summary={revenueSummary(data.monthly)}
          table={
            <FigureTable
              caption="Revenue won per month"
              columns={['Month', 'Revenue won']}
              rows={monthRows('revenue_cents')}
            />
          }
        >
          <RevenueChart months={data.monthly} />
        </ChartPanel>
        <ChartPanel
          title="Deals won"
          note="Per month"
          summary={dealsWonSummary(data.monthly)}
          table={
            <FigureTable caption="Deals won per month" columns={['Month', 'Deals won']} rows={monthRows('deals_won')} />
          }
        >
          <DealsWonChart months={data.monthly} />
        </ChartPanel>
      </div>
      <div className="grid row3">
        <FunnelPanel funnel={data.funnel} />
        <PipelinePanel pipeline={data.pipeline} />
      </div>
      <div className="grid row4">
        <FollowUpsPanel followUps={data.follow_ups} today={data.today} />
        <RecentPanel recent={data.recent} />
      </div>
    </>
  )
}
