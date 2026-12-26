// Record pages (spec 2.5): a header with the name, key facts and actions,
// then details and linked records on the left and the timeline on the right.
import type { ReactNode } from 'react'
import { Sep } from './Sep'
import { useParams } from 'react-router-dom'

/** The record id from the address, or null if it isn't a whole number. */
export function useRecordId(): number | null {
  const { id } = useParams()
  return id && /^\d+$/.test(id) ? Number(id) : null
}

export function RecordColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="record">
      <div className="record-left">{left}</div>
      <div className="record-right">{right}</div>
    </div>
  )
}

export function Section({
  title,
  note,
  action,
  children,
}: {
  title: string
  note?: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel" aria-label={title}>
      <div className="head">
        <h2>{title}</h2>
        {action ?? (note ? <span className="note">{note}</span> : null)}
      </div>
      {children}
    </section>
  )
}

/** Label and value pairs. An empty value shows a muted "None" unless `empty` says otherwise. */
export function Details({ items }: { items: { label: string; value: ReactNode; empty?: string; mono?: boolean }[] }) {
  return (
    <dl className="details">
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd className={item.mono ? 'mono' : undefined}>
            {item.value === null || item.value === undefined || item.value === '' ? (
              <span className="muted">{item.empty ?? 'None'}</span>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Facts under the page title, separated by dots. */
export function Facts({ children }: { children: ReactNode[] }) {
  const shown = children.filter(Boolean)
  return (
    <span className="facts">
      {shown.map((c, i) => (
        <span key={i}>
          {i > 0 ? <Sep /> : null}
          {c}
        </span>
      ))}
    </span>
  )
}
