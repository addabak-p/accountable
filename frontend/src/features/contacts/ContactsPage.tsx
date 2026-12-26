import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Contact, ContactStatus } from '../../api/types'
import { useContacts } from '../../api/hooks'
import { None, StatusBadge, statusName } from '../../components/Badge'
import { columnHelper, DataTable, type DataColumn } from '../../components/DataTable'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { RowActions } from '../../components/RowActions'
import { DeleteContactDialog, type DeleteTarget } from '../deletes/DeleteDialogs'
import { ContactForm, STATUSES } from './ContactForm'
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
      return organization_id && organization_name ? (
        <Link to={`/organizations/${organization_id}`}>{organization_name}</Link>
      ) : (
        <None />
      )
    },
  }),
  col.accessor((c) => c.job_title ?? undefined, {
    id: 'job_title',
    header: 'Job title',
    sortFn: 'text',
    sortUndefined: 'last',
  }),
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

const NOUN = { one: 'contact', many: 'contacts' }
const STATUS_ORDER = { lead: 0, qualified: 1, customer: 2 } as const

/** R25: All, Lead, Qualified, Customer. A group of toggle buttons, one pressed at a time. */
function StatusFilter({
  value,
  onChange,
}: {
  value: ContactStatus | null
  onChange: (v: ContactStatus | null) => void
}) {
  const options: { key: ContactStatus | null; label: string }[] = [
    { key: null, label: 'All' },
    ...STATUSES.map((s) => ({ key: s, label: statusName(s) })),
  ]
  return (
    <div className="segmented filter" role="group" aria-label="Status">
      {options.map((o) => (
        <button key={o.label} type="button" aria-pressed={value === o.key} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ContactsPage() {
  const [status, setStatus] = useState<ContactStatus | null>(null)
  const query = useContacts(status)
  const navigate = useNavigate()
  const sort = useMemo(() => [{ id: 'name', desc: false }], [])
  const [form, setForm] = useState<{ contact: Contact | null } | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  return (
    <>
      <PageHeader
        title="Contacts"
        actions={
          <button type="button" className="btn primary" onClick={() => setForm({ contact: null })}>
            <Icon name="plus" size={16} />
            Add contact
          </button>
        }
      />
      <QueryState query={query}>
        {(rows) => (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(c) => String(c.id)}
            noun={NOUN}
            initialSort={sort}
            onRowClick={(c) => navigate(`/contacts/${c.id}`)}
            rowActions={(c) => (
              <RowActions name={c.name} onEdit={() => setForm({ contact: c })} onDelete={() => setDeleting(c)} />
            )}
            emptyText={
              status ? `No contacts with the status ${statusName(status)}.` : 'No contacts yet. Add one to get started.'
            }
            tools={<StatusFilter value={status} onChange={setStatus} />}
          />
        )}
      </QueryState>
      <ContactForm open={form !== null} onOpenChange={(open) => !open && setForm(null)} contact={form?.contact} />
      <DeleteContactDialog target={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}
