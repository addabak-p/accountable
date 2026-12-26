// R28: details, its contacts, its deals with stage and value, and a timeline
// that keeps the activities of its deleted contacts (concern 2).
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useOrganization, useOrganizationTimeline } from '../../api/hooks'
import type { OrganizationDetail } from '../../api/types'
import { StageLabel, StatusBadge } from '../../components/Badge'
import { EmptyState } from '../../components/EmptyState'
import { NotFound } from '../../components/NotFound'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { Details, Facts, RecordColumns, Section, useRecordId } from '../../components/RecordLayout'
import { Timeline } from '../../components/Timeline'
import { WebsiteLink } from '../../components/WebsiteLink'
import { money } from '../../lib/format'
import { DeleteOrganizationDialog } from '../deletes/DeleteDialogs'
import { OrganizationForm } from './OrganizationForm'

export function OrganizationPage() {
  const id = useRecordId()
  // The key starts a fresh page for each record: without it, a form left open would save onto the next one.
  return id === null ? <NotFound /> : <OrganizationById key={id} id={id} />
}

function OrganizationById({ id }: { id: number }) {
  return <QueryState query={useOrganization(id)}>{(org) => <OrganizationView org={org} />}</QueryState>
}

function OrganizationView({ org }: { org: OrganizationDetail }) {
  const navigate = useNavigate()
  const timeline = useOrganizationTimeline(org.id)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  return (
    <>
      <PageHeader
        title={org.name}
        sub={<Facts>{[org.industry, org.website ? <WebsiteLink value={org.website} /> : null]}</Facts>}
        actions={
          <>
            <button type="button" className="btn quiet" aria-label="Edit organization" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button
              type="button"
              className="btn quiet"
              aria-label="Delete organization"
              onClick={() => setDeleting(true)}
            >
              Delete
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
                  { label: 'Website', value: org.website ? <WebsiteLink value={org.website} /> : null },
                  { label: 'Industry', value: org.industry },
                  { label: 'Notes', value: org.notes ? <span className="notes">{org.notes}</span> : null },
                ]}
              />
            </Section>
            <Section title="Contacts" note={`${org.contacts.length}`}>
              {org.contacts.length ? (
                <ul className="linked">
                  {org.contacts.map((c) => (
                    <li key={c.id}>
                      <span>
                        <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                        {c.job_title ? <span className="muted"> · {c.job_title}</span> : null}
                      </span>
                      <StatusBadge status={c.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>No contacts at this organization.</EmptyState>
              )}
            </Section>
            <Section title="Deals" note={`${org.deals.length}`}>
              {org.deals.length ? (
                <ul className="linked">
                  {org.deals.map((d) => (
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
                <EmptyState>No deals with this organization.</EmptyState>
              )}
            </Section>
          </>
        }
        right={
          <Section title="Timeline" note="Newest first">
            <QueryState query={timeline}>
              {(entries) => <Timeline entries={entries} context="organization" />}
            </QueryState>
          </Section>
        }
      />
      <OrganizationForm open={editing} onOpenChange={setEditing} organization={org} />
      <DeleteOrganizationDialog
        target={deleting ? org : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/organizations')}
      />
    </>
  )
}
