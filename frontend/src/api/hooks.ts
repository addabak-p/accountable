// TanStack Query hooks, one group per resource. Every save refreshes all
// cached data when it settles: records link to each other (deleting an
// organization changes contacts, deals and the dashboard), and a local API
// answers quickly, so refreshing everything is simpler than tracking each link.
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, query } from './client'
import type {
  Activity,
  ActivityInput,
  Contact,
  ContactDeleteCheck,
  ContactDetail,
  ContactInput,
  ContactStatus,
  Dashboard,
  Deal,
  DealDeleteCheck,
  DealInput,
  DealMoveInput,
  Organization,
  OrganizationDeleteCheck,
  OrganizationDetail,
  OrganizationInput,
  OrganizationRow,
  StageHistoryRow,
  TimelineEntry,
} from './types'

export const keys = {
  organizations: ['organizations'] as const,
  organization: (id: number) => ['organizations', id] as const,
  organizationTimeline: (id: number) => ['organizations', id, 'timeline'] as const,
  contacts: (status?: ContactStatus | null) => ['contacts', 'list', status ?? 'all'] as const,
  contact: (id: number) => ['contacts', id] as const,
  contactTimeline: (id: number) => ['contacts', id, 'timeline'] as const,
  deals: ['deals', 'list'] as const,
  deal: (id: number) => ['deals', id] as const,
  dealTimeline: (id: number) => ['deals', id, 'timeline'] as const,
  dealHistory: (id: number) => ['deals', id, 'history'] as const,
  dashboard: ['dashboard'] as const,
}

export const refreshAll = (client: QueryClient) => client.invalidateQueries()

// ---------- Reads ----------

export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api<OrganizationRow[]>('/organizations') })

export const useOrganization = (id: number) =>
  useQuery({ queryKey: keys.organization(id), queryFn: () => api<OrganizationDetail>(`/organizations/${id}`) })

export const useOrganizationTimeline = (id: number) =>
  useQuery({ queryKey: keys.organizationTimeline(id), queryFn: () => api<TimelineEntry[]>(`/organizations/${id}/timeline`) })

export const useContacts = (status?: ContactStatus | null) =>
  useQuery({ queryKey: keys.contacts(status), queryFn: () => api<Contact[]>(`/contacts${query({ status })}`) })

export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => api<ContactDetail>(`/contacts/${id}`) })

export const useContactTimeline = (id: number) =>
  useQuery({ queryKey: keys.contactTimeline(id), queryFn: () => api<TimelineEntry[]>(`/contacts/${id}/timeline`) })

export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api<Deal[]>('/deals') })

export const useDeal = (id: number) => useQuery({ queryKey: keys.deal(id), queryFn: () => api<Deal>(`/deals/${id}`) })

export const useDealTimeline = (id: number) =>
  useQuery({ queryKey: keys.dealTimeline(id), queryFn: () => api<TimelineEntry[]>(`/deals/${id}/timeline`) })

export const useDealHistory = (id: number) =>
  useQuery({ queryKey: keys.dealHistory(id), queryFn: () => api<StageHistoryRow[]>(`/deals/${id}/history`) })

export const useDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard') })

// Delete checks and duplicate checks are asked for when needed, not cached.
export const fetchOrganizationDeleteCheck = (id: number) =>
  api<OrganizationDeleteCheck>(`/organizations/${id}/delete-check`)
export const fetchContactDeleteCheck = (id: number) => api<ContactDeleteCheck>(`/contacts/${id}/delete-check`)
export const fetchDealDeleteCheck = (id: number) => api<DealDeleteCheck>(`/deals/${id}/delete-check`)

export const fetchOrganizationDuplicates = (name: string, excludeId?: number | null) =>
  api<Organization[]>(`/organizations/duplicates${query({ name, exclude_id: excludeId })}`)
export const fetchContactDuplicates = (email: string, excludeId?: number | null) =>
  api<Contact[]>(`/contacts/duplicates${query({ email, exclude_id: excludeId })}`)

// ---------- Writes ----------

function useSave<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: fn, onSettled: () => refreshAll(client) })
}

export const useSaveOrganization = () =>
  useSave(({ id, data }: { id?: number; data: OrganizationInput }) =>
    id ? api<Organization>(`/organizations/${id}`, 'PUT', data) : api<Organization>('/organizations', 'POST', data),
  )

export const useDeleteOrganization = () => useSave((id: number) => api<void>(`/organizations/${id}`, 'DELETE'))

export const useSaveContact = () =>
  useSave(({ id, data }: { id?: number; data: ContactInput }) =>
    id ? api<Contact>(`/contacts/${id}`, 'PUT', data) : api<Contact>('/contacts', 'POST', data),
  )

export const useDeleteContact = () => useSave((id: number) => api<void>(`/contacts/${id}`, 'DELETE'))

export const useSaveDeal = () =>
  useSave(({ id, data }: { id?: number; data: DealInput }) =>
    id ? api<Deal>(`/deals/${id}`, 'PUT', data) : api<Deal>('/deals', 'POST', data),
  )

export const useMoveDeal = () =>
  useSave(({ id, data }: { id: number; data: DealMoveInput }) => api<Deal>(`/deals/${id}/move`, 'POST', data))

export const useDeleteDeal = () => useSave((id: number) => api<void>(`/deals/${id}`, 'DELETE'))

export const useSaveActivity = () =>
  useSave(({ id, data }: { id?: number; data: ActivityInput }) =>
    id ? api<Activity>(`/activities/${id}`, 'PUT', data) : api<Activity>('/activities', 'POST', data),
  )

export const useMarkDone = () => useSave((id: number) => api<Activity>(`/activities/${id}/done`, 'POST'))

export const useDeleteActivity = () => useSave((id: number) => api<void>(`/activities/${id}`, 'DELETE'))
