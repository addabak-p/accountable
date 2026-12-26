import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { OrganizationRow } from '../../api/types'
import { useOrganizations } from '../../api/hooks'
import { columnHelper, DataTable, type DataColumn } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { Icon } from '../../components/Icon'
import { RowActions } from '../../components/RowActions'
import { WebsiteLink } from '../../components/WebsiteLink'
import { DeleteOrganizationDialog, type DeleteTarget } from '../deletes/DeleteDialogs'
import { OrganizationForm } from './OrganizationForm'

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
  col.accessor((o) => o.industry ?? undefined, {
    id: 'industry',
    header: 'Industry',
    sortFn: 'text',
    sortUndefined: 'last',
  }),
  col.accessor((o) => o.website ?? undefined, {
    id: 'website',
    header: 'Website',
    sortFn: 'text',
    sortUndefined: 'last',
    cell: (c) => <WebsiteLink value={c.row.original.website} />,
  }),
  col.accessor('contact_count', {
    header: 'Contacts',
    sortFn: 'basic',
    meta: { numeric: true },
    enableGlobalFilter: false,
  }),
  col.accessor('open_deal_count', {
    header: 'Open deals',
    sortFn: 'basic',
    meta: { numeric: true },
    enableGlobalFilter: false,
  }),
]

export function OrganizationsPage() {
  const query = useOrganizations()
  const navigate = useNavigate()
  const sort = useMemo(() => [{ id: 'name', desc: false }], [])
  const [form, setForm] = useState<{ organization: OrganizationRow | null } | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  return (
    <>
      <PageHeader
        title="Organizations"
        actions={
          <button type="button" className="btn primary" onClick={() => setForm({ organization: null })}>
            <Icon name="plus" size={16} />
            Add organization
          </button>
        }
      />
      <QueryState query={query}>
        {(rows) => (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(o) => String(o.id)}
            noun={{ one: 'organization', many: 'organizations' }}
            initialSort={sort}
            onRowClick={(o) => navigate(`/organizations/${o.id}`)}
            rowActions={(o) => (
              <RowActions name={o.name} onEdit={() => setForm({ organization: o })} onDelete={() => setDeleting(o)} />
            )}
            emptyText="No organizations yet. Add one to get started."
          />
        )}
      </QueryState>
      <OrganizationForm
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        organization={form?.organization}
      />
      <DeleteOrganizationDialog target={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}
