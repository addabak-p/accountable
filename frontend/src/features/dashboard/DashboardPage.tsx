// Phase 3: the dashboard header with today's date in Instrument Serif.
// The tiles, charts and lists come in Phase 6.
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { todayISO } from '../../lib/dates'
import { longDate } from '../../lib/format'

export function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" sub={<span className="serif">{longDate(todayISO())}</span>} />
      <EmptyState large>The dashboard figures are not built yet.</EmptyState>
    </>
  )
}
