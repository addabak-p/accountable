// R54: the dashboard search, run in the browser on the lists the app already
// has (spec 2.4: lists return every live row). It matches names, organization
// names and emails, ignoring case, and groups the results.
import type { Contact, Deal, OrganizationRow } from '../../api/types'
import { money } from '../../lib/format'
import { stageName } from '../../lib/stages'

export type ResultKind = 'deal' | 'organization' | 'contact'

export interface SearchResult {
  kind: ResultKind
  id: number
  name: string
  /** The second line, such as "Halden Logistics · Proposal". */
  sub: string
  /** Shown on the right: a deal's value. */
  right?: string
  to: string
}

export interface ResultGroup {
  kind: ResultKind
  title: 'Deals' | 'Organizations' | 'Contacts'
  results: SearchResult[]
}

export const LIMITS = { deal: 4, organization: 3, contact: 3 } as const

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const joinParts = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ')

export interface SearchData {
  deals: readonly Deal[]
  organizations: readonly OrganizationRow[]
  contacts: readonly Contact[]
}

/** The groups that have results, in the order Deals, Organizations, Contacts. Empty for a blank query. */
export function searchAll(query: string, data: SearchData): ResultGroup[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const has = (...texts: (string | null | undefined)[]) => texts.some((t) => t?.toLowerCase().includes(q))
  // Names that start with the query first, then names that contain it, then other matches; list order otherwise.
  const rank = (name: string) => (name.toLowerCase().startsWith(q) ? 0 : name.toLowerCase().includes(q) ? 1 : 2)
  const best = <T extends { name: string }>(rows: readonly T[], keep: (row: T) => boolean) =>
    rows
      .filter(keep)
      .map((row, i) => ({ row, i, r: rank(row.name) }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map((x) => x.row)

  const deals = best(data.deals, (d) => has(d.name, d.organization_name))
    .slice(0, LIMITS.deal)
    .map<SearchResult>((d) => ({
      kind: 'deal',
      id: d.id,
      name: d.name,
      sub: joinParts(d.organization_name, stageName(d.stage)),
      right: money(d.value_cents),
      to: `/deals/${d.id}`,
    }))
  const organizations = best(data.organizations, (o) => has(o.name))
    .slice(0, LIMITS.organization)
    .map<SearchResult>((o) => ({
      kind: 'organization',
      id: o.id,
      name: o.name,
      sub: joinParts(plural(o.contact_count, 'contact'), plural(o.open_deal_count, 'open deal')),
      to: `/organizations/${o.id}`,
    }))
  const contacts = best(data.contacts, (c) => has(c.name, c.organization_name, c.email))
    .slice(0, LIMITS.contact)
    .map<SearchResult>((c) => ({
      kind: 'contact',
      id: c.id,
      name: c.name,
      sub: joinParts(c.organization_name, c.email),
      to: `/contacts/${c.id}`,
    }))

  const groups: ResultGroup[] = [
    { kind: 'deal', title: 'Deals', results: deals },
    { kind: 'organization', title: 'Organizations', results: organizations },
    { kind: 'contact', title: 'Contacts', results: contacts },
  ]
  return groups.filter((g) => g.results.length > 0)
}

/** The text split around the first match, for highlighting it. */
export function highlight(text: string, query: string): { before: string; match: string; after: string } | null {
  const q = query.trim().toLowerCase()
  const at = q ? text.toLowerCase().indexOf(q) : -1
  if (at < 0) return null
  return { before: text.slice(0, at), match: text.slice(at, at + q.length), after: text.slice(at + q.length) }
}
