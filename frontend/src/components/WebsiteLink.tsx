import { safeHref } from '../lib/safeHref'

/** S5: a website is a link only if it is http(s); anything else shows as plain text. */
export function WebsiteLink({ value }: { value: string | null }) {
  if (!value) return null
  const href = safeHref(value)
  if (!href) return <span className="unsafe-url">{value}</span>
  const label = value.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  )
}
