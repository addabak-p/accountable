// Phase 3 record pages: the name, and "This record no longer exists" for a
// missing or deleted record. Phase 4 replaces these with the full pages
// (details, linked records, timeline).
import { useParams } from 'react-router-dom'
import { useContact, useDeal, useOrganization } from '../../api/hooks'
import { EmptyState } from '../../components/EmptyState'
import { NotFound } from '../../components/NotFound'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'

/** The record id from the address, or null if it isn't a whole number. */
export function useRecordId(): number | null {
  const { id } = useParams()
  return id && /^\d+$/.test(id) ? Number(id) : null
}

function Placeholder({ name }: { name: string }) {
  return (
    <>
      <PageHeader title={name} />
      <EmptyState large>Details for this record are not built yet.</EmptyState>
    </>
  )
}

function OrganizationById({ id }: { id: number }) {
  return <QueryState query={useOrganization(id)}>{(o) => <Placeholder name={o.name} />}</QueryState>
}
function ContactById({ id }: { id: number }) {
  return <QueryState query={useContact(id)}>{(c) => <Placeholder name={c.name} />}</QueryState>
}
function DealById({ id }: { id: number }) {
  return <QueryState query={useDeal(id)}>{(d) => <Placeholder name={d.name} />}</QueryState>
}

export function OrganizationPage() {
  const id = useRecordId()
  return id === null ? <NotFound /> : <OrganizationById id={id} />
}
export function ContactPage() {
  const id = useRecordId()
  return id === null ? <NotFound /> : <ContactById id={id} />
}
export function DealPage() {
  const id = useRecordId()
  return id === null ? <NotFound /> : <DealById id={id} />
}
