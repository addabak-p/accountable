import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { OrganizationRow } from '../../api/types'
import { useOrganizations } from '../../api/hooks'
import { columnHelper, DataTable, type DataColumn } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { WebsiteLink } from '../../components/WebsiteLink'

const col = columnHelper<OrganizationRow>()

// R27: Name, Industry, Website, Contacts, Open deals.
const columns: DataColumn<OrganizationRow>[] = [
  col.accessor('name', {
    header: 'Name',
    sortFn: 'text',
    cell: (c) => (
      <Link className="cell-link" to={`/organizations/${c.row.original.id}`}>
        {c.getValue()}
      </Link>
    ),
  }),
  col.accessor((o) => o.industry ?? undefined, { id: 'industry', header: 'Industry', sortFn: 'text', sortUndefined: 'last' }),
  col.accessor((o) => o.website ?? undefined, {
    id: 'website',
    header: 'Website',
    sortFn: 'text',
    sortUndefined: 'last',
    cell: (c) => <WebsiteLink value={c.row.original.website} />,
  }),
  col.accessor('contact_count', { header: 'Contacts', sortFn: 'basic', meta: { numeric: true }, enableGlobalFilter: false }),
  col.accessor('open_deal_count', { header: 'Open deals', sortFn: 'basic', meta: { numeric: true }, enableGlobalFilter: false }),
]

export function OrganizationsPage() {
  const query = useOrganizations()
  const navigate = useNavigate()
  const sort = useMemo(() => [{ id: 'name', desc: false }], [])
  return (
    <>
      <PageHeader title="Organizations" />
      <QueryState query={query}>
        {(rows) => (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(o) => String(o.id)}
            noun={{ one: 'organization', many: 'organizations' }}
            initialSort={sort}
            onRowClick={(o) => navigate(`/organizations/${o.id}`)}
            emptyText="No organizations yet."
          />
        )}
      </QueryState>
    </>
  )
}
