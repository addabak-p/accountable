import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Deal } from '../../api/types'
import { useDeals } from '../../api/hooks'
import { LateBadge, None, StageLabel } from '../../components/Badge'
import { columnHelper, DataTable, type DataColumn } from '../../components/DataTable'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { RowActions } from '../../components/RowActions'
import { DeleteDealDialog, type DeleteTarget } from '../deletes/DeleteDialogs'
import { DealForm } from './DealForm'
import { QueryState } from '../../components/QueryState'
import { expectedCents, formatDate, money } from '../../lib/format'
import { STAGE_KEYS, stageName } from '../../lib/stages'

const col = columnHelper<Deal>()

// R27: Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date.
const columns: DataColumn<Deal>[] = [
  col.accessor('name', {
    header: 'Name',
    sortFn: 'text',
    cell: (c) => (
      <Link className="cell-link" to={`/deals/${c.row.original.id}`}>
        {c.getValue()}
      </Link>
    ),
  }),
  col.accessor((d) => d.organization_name ?? undefined, {
    id: 'organization',
    header: 'Organization',
    sortFn: 'text',
    sortUndefined: 'last',
    cell: (c) => {
      const { organization_id, organization_name } = c.row.original
      return organization_id && organization_name ? (
        <Link to={`/organizations/${organization_id}`}>{organization_name}</Link>
      ) : (
        <None />
      )
    },
  }),
  col.accessor((d) => d.main_contact_name ?? undefined, {
    id: 'main_contact',
    header: 'Main contact',
    sortFn: 'text',
    sortUndefined: 'last',
    cell: (c) => {
      const { main_contact_id, main_contact_name } = c.row.original
      return main_contact_id && main_contact_name ? (
        <Link to={`/contacts/${main_contact_id}`}>{main_contact_name}</Link>
      ) : (
        <None />
      )
    },
  }),
  // Sorted in board order, searched by name.
  col.accessor((d) => stageName(d.stage), {
    id: 'stage',
    header: 'Stage',
    sortFn: (a, b) => STAGE_KEYS.indexOf(a.original.stage) - STAGE_KEYS.indexOf(b.original.stage),
    cell: (c) => <StageLabel stageKey={c.row.original.stage} />,
  }),
  col.accessor('value_cents', {
    id: 'value',
    header: 'Value',
    sortFn: 'basic',
    meta: { numeric: true },
    enableGlobalFilter: false,
    cell: (c) => money(c.getValue()),
  }),
  col.accessor('probability', {
    header: 'Probability',
    sortFn: 'basic',
    meta: { numeric: true },
    enableGlobalFilter: false,
    cell: (c) => `${c.getValue()}%`,
  }),
  col.accessor((d) => expectedCents(d.value_cents, d.probability), {
    id: 'expected',
    header: 'Expected revenue',
    sortFn: 'basic',
    meta: { numeric: true },
    enableGlobalFilter: false,
    cell: (c) => money(c.getValue()),
  }),
  col.accessor((d) => d.close_date ?? undefined, {
    id: 'close_date',
    header: 'Close date',
    sortFn: 'basic',
    sortUndefined: 'last',
    meta: { numeric: true },
    enableGlobalFilter: false,
    cell: (c) => {
      const { close_date, late } = c.row.original
      if (!close_date) return <span className="none muted">No close date</span>
      return (
        <span className="date-cell">
          {late ? <LateBadge /> : null}
          {formatDate(close_date)}
        </span>
      )
    },
  }),
]

export function DealsPage() {
  const query = useDeals()
  const navigate = useNavigate()
  const sort = useMemo(() => [{ id: 'name', desc: false }], [])
  const [form, setForm] = useState<{ deal: Deal | null } | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  return (
    <>
      <PageHeader
        title="Deals"
        actions={
          <button type="button" className="btn primary" onClick={() => setForm({ deal: null })}>
            <Icon name="plus" size={16} />
            Add deal
          </button>
        }
      />
      <QueryState query={query}>
        {(rows) => (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(d) => String(d.id)}
            noun={{ one: 'deal', many: 'deals' }}
            initialSort={sort}
            onRowClick={(d) => navigate(`/deals/${d.id}`)}
            rowActions={(d) => (
              <RowActions name={d.name} onEdit={() => setForm({ deal: d })} onDelete={() => setDeleting(d)} />
            )}
            emptyText="No deals yet. Add one to get started."
          />
        )}
      </QueryState>
      <DealForm open={form !== null} onOpenChange={(open) => !open && setForm(null)} deal={form?.deal} />
      <DeleteDealDialog target={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}
