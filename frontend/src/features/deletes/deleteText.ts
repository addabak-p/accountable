// What each delete dialog says will happen (R17–R20, spec 2.7). Each line is
// one consequence, worked out by the API's delete-check.
import type { ContactDeleteCheck, DealDeleteCheck, OrganizationDeleteCheck } from '../../api/types'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const names = (list: { name: string }[]) => list.map((d) => d.name).join(', ')

/** "Delete Northwind? Its 3 contacts and 2 deals will stay, with no organization. 1 deal with no main contact will be deleted: Northwind renewal." */
export function organizationDeleteLines(check: OrganizationDeleteCheck): string[] {
  const lines: string[] = []
  const kept = [
    check.contacts_to_unlink ? count(check.contacts_to_unlink, 'contact', 'contacts') : null,
    check.deals_to_unlink ? count(check.deals_to_unlink, 'deal', 'deals') : null,
  ].filter(Boolean)
  if (kept.length) lines.push(`Its ${kept.join(' and ')} will stay, with no organization.`)
  const doomed = check.deals_to_delete
  if (doomed.length) {
    lines.push(`${count(doomed.length, 'deal', 'deals')} with no main contact will be deleted: ${names(doomed)}.`)
  }
  if (check.activities_to_delete) {
    lines.push(
      `${count(check.activities_to_delete, 'activity', 'activities')} kept from its deleted contacts will be deleted too.`,
    )
  }
  if (!lines.length) lines.push('It has no contacts or deals.')
  return lines
}

/** "Delete Jane Doe? Their 5 activities will stay on Northwind's timeline. Their 2 deals will have no main contact." */
export function contactDeleteLines(check: ContactDeleteCheck): string[] {
  const lines: string[] = []
  const n = check.activity_count
  if (n) {
    lines.push(
      check.activities === 'kept'
        ? `Their ${count(n, 'activity', 'activities')} will stay on ${check.organization_name}'s timeline.`
        : `Their ${count(n, 'activity', 'activities')} will be deleted too.`,
    )
  }
  if (check.deals_to_unlink)
    lines.push(`Their ${count(check.deals_to_unlink, 'deal', 'deals')} will have no main contact.`)
  const doomed = check.deals_to_delete
  if (doomed.length) {
    lines.push(`${count(doomed.length, 'deal', 'deals')} with no organization will be deleted: ${names(doomed)}.`)
  }
  if (!lines.length) lines.push('They have no activities or deals.')
  return lines
}

/** "Delete Acme Rollout? It has 4 activities, which will be deleted too. This deal is still open." */
export function dealDeleteLines(check: DealDeleteCheck): string[] {
  const n = check.activity_count
  const lines = [
    n ? `It has ${count(n, 'activity', 'activities')}, which will be deleted too.` : 'It has no activities.',
  ]
  if (check.is_open) lines.push('This deal is still open.')
  return lines
}
