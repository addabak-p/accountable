// Test helpers: render inside the query client and a router, with fetch
// answered by a small fake API.
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { createQueryClient } from './api/queryClient'

export const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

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
export const get = (url: string, body: unknown): Answer => (c) => (c.method === 'GET' && c.url === `/api${url}` ? json(body) : undefined)

export function renderWithApp(ui: ReactElement) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}
