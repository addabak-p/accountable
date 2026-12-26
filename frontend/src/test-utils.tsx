// Test helpers: render inside the query client and a router, with fetch
// answered by a small fake API.
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { vi } from 'vitest'
import { createQueryClient } from './api/queryClient'
import type { ActivityEntry, Contact, Deal, OrganizationRow } from './api/types'
import { routes } from './routes'

export const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

export interface Call {
  method: string
  url: string
  body: unknown
}

export type Answer = (call: Call) => Response | undefined

/** Stub fetch. Each answer returns a response or undefined to pass; unmatched calls get 404. */
export function fakeApi(...answers: Answer[]) {
  const calls: Call[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }
    calls.push(call)
    for (const answer of answers) {
      const response = answer(call)
      if (response) return response
    }
    return json({ error: 'This record no longer exists', fields: {} }, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock, writes: () => calls.filter((c) => c.method !== 'GET') }
}

/** Answer GET `url` (exact path, query string included) with `body`. */
export const get =
  (url: string, body: unknown): Answer =>
  (c) =>
    c.method === 'GET' && c.url === `/api${url}` ? json(body) : undefined

export function renderWithApp(ui: ReactElement) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

/** The whole app, opened at `path`. */
export function renderRoute(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

/** Answer a write: `method` to exactly `url`. */
export const on =
  (method: string, url: string, body: unknown, status = 200): Answer =>
  (c) =>
    c.method === method && c.url === `/api${url}` ? json(body, status) : undefined

const TIMES = { created_at: '2026-12-01T09:00:00', updated_at: '2026-12-01T09:00:00' }

export const aDeal = (over: Partial<Deal> = {}): Deal => ({
  id: 5,
  name: 'Route planning',
  stage: 'proposal',
  value_cents: 28_500_00,
  probability: 20,
  close_date: '2026-12-20',
  position: 1,
  organization_id: 7,
  organization_name: 'Northwind',
  main_contact_id: 3,
  main_contact_name: 'Jane Smith',
  late: false,
  ...TIMES,
  ...over,
})

export const aContact = (over: Partial<Contact> = {}): Contact => ({
  id: 3,
  name: 'Jane Smith',
  email: 'jane@northwind.example',
  phone: '(555) 010-2000',
  job_title: 'Buyer',
  status: 'qualified',
  organization_id: 7,
  organization_name: 'Northwind',
  ...TIMES,
  ...over,
})

export const anOrganization = (over: Partial<OrganizationRow> = {}): OrganizationRow => ({
  id: 7,
  name: 'Northwind',
  website: 'https://northwind.example',
  industry: 'Retail',
  notes: null,
  contact_count: 1,
  open_deal_count: 1,
  ...TIMES,
  ...over,
})

export const anActivity = (over: Partial<ActivityEntry> = {}): ActivityEntry => ({
  kind: 'activity',
  id: 11,
  type: 'call',
  description: 'Called about pricing',
  at: '2026-12-10T10:00:00',
  follow_up_date: null,
  done: false,
  contact: null,
  deal: null,
  organization: null,
  ...over,
})
