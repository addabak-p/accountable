import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Contact } from '../../api/types'
import { useContacts } from '../../api/hooks'
import { None, StatusBadge, statusName } from '../../components/Badge'
import { columnHelper, DataTable, type DataColumn } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'

const col = columnHelper<Contact>()

// R27: Name, Organization, Job title, Email, Phone, Status.
const columns: DataColumn<Contact>[] = [
  col.accessor('name', {
    header: 'Name',
    sortFn: 'text',
    cell: (c) => (
      <Link className="cell-link" to={`/contacts/${c.row.original.id}`}>
        {c.getValue()}
      </Link>
    ),
  }),
  col.accessor((c) => c.organization_name ?? undefined, {
    id: 'organization',
    header: 'Organization',
    sortFn: 'text',
    sortUndefined: 'last',
    cell: (c) => {
      const { organization_id, organization_name } = c.row.original
      return organization_id && organization_name ? <Link to={`/organizations/${organization_id}`}>{organization_name}</Link> : <None />
    },
  }),
  col.accessor((c) => c.job_title ?? undefined, { id: 'job_title', header: 'Job title', sortFn: 'text', sortUndefined: 'last' }),
  col.accessor((c) => c.email ?? undefined, { id: 'email', header: 'Email', sortFn: 'text', sortUndefined: 'last' }),
  col.accessor((c) => c.phone ?? undefined, { id: 'phone', header: 'Phone', sortFn: 'text', sortUndefined: 'last' }),
  // Sorted by the status's place in the sales process, searched by its name.
  col.accessor((c) => statusName(c.status), {
    id: 'status',
    header: 'Status',
    sortFn: (a, b) => STATUS_ORDER[a.original.status] - STATUS_ORDER[b.original.status],
    cell: (c) => <StatusBadge status={c.row.original.status} />,
  }),
]

const STATUS_ORDER = { lead: 0, qualified: 1, customer: 2 } as const

export function ContactsPage() {
  const query = useContacts()
  const navigate = useNavigate()
  const sort = useMemo(() => [{ id: 'name', desc: false }], [])
  return (
    <>
      <PageHeader title="Contacts" />
      <QueryState query={query}>
        {(rows) => (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(c) => String(c.id)}
            noun={{ one: 'contact', many: 'contacts' }}
            initialSort={sort}
            onRowClick={(c) => navigate(`/contacts/${c.id}`)}
            emptyText="No contacts yet."
          />
        )}
      </QueryState>
    </>
  )
}
