// R29: details, a link to the organization, the deals where they are the main
// contact, and a timeline of their activities and those deals' activities,
// each deal activity labelled with the deal's name. R31: Log activity.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useContact, useContactTimeline } from '../../api/hooks'
import type { ContactDetail } from '../../api/types'
import { ActivityForm } from '../../components/ActivityForm'
import { StageLabel, StatusBadge } from '../../components/Badge'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { NotFound } from '../../components/NotFound'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { Details, Facts, RecordColumns, Section, useRecordId } from '../../components/RecordLayout'
import { Timeline } from '../../components/Timeline'
import { money } from '../../lib/format'
import { DeleteContactDialog } from '../deletes/DeleteDialogs'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const id = useRecordId()
  // The key starts a fresh page for each record: without it, a form left open would save onto the next one.
  return id === null ? <NotFound /> : <ContactById key={id} id={id} />
}

function ContactById({ id }: { id: number }) {
  return <QueryState query={useContact(id)}>{(contact) => <ContactView contact={contact} />}</QueryState>
}

function ContactView({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate()
  const timeline = useContactTimeline(contact.id)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [logging, setLogging] = useState(false)
  const org =
    contact.organization_id && contact.organization_name ? (
      <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
    ) : null

  return (
    <>
      <PageHeader
        title={contact.name}
        sub={
          <Facts>
            {[
              contact.job_title,
              org ?? <span className="muted">No organization</span>,
              <StatusBadge key="s" status={contact.status} />,
            ]}
          </Facts>
        }
        actions={
          <>
            <button type="button" className="btn quiet" aria-label="Edit contact" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button type="button" className="btn quiet" aria-label="Delete contact" onClick={() => setDeleting(true)}>
              Delete
            </button>
            <button type="button" className="btn primary" onClick={() => setLogging(true)}>
              <Icon name="note" size={16} />
              Log activity
            </button>
          </>
        }
      />
      <RecordColumns
        left={
          <>
            <Section title="Details">
              <Details
                items={[
                  { label: 'Organization', value: org },
                  { label: 'Email', value: contact.email },
                  { label: 'Phone', value: contact.phone },
                  { label: 'Job title', value: contact.job_title },
                  { label: 'Status', value: <StatusBadge status={contact.status} /> },
                ]}
              />
            </Section>
            <Section title="Deals" note="As main contact">
              {contact.deals.length ? (
                <ul className="linked">
                  {contact.deals.map((d) => (
                    <li key={d.id}>
                      <span>
                        <Link to={`/deals/${d.id}`}>{d.name}</Link>
                        <span className="muted"> · </span>
                        <StageLabel stageKey={d.stage} />
                      </span>
                      <span className="mono">{money(d.value_cents)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>Not the main contact on any deal.</EmptyState>
              )}
            </Section>
          </>
        }
        right={
          <Section title="Timeline" note="Newest first">
            <QueryState query={timeline}>{(entries) => <Timeline entries={entries} context="contact" />}</QueryState>
          </Section>
        }
      />
      <ContactForm open={editing} onOpenChange={setEditing} contact={contact} />
      <ActivityForm open={logging} onOpenChange={setLogging} target={{ contact_id: contact.id }} />
      <DeleteContactDialog
        target={deleting ? contact : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/contacts')}
      />
    </>
  )
}
