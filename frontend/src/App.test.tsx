// The shell, routing and API client together, with fetch mocked.
import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, NETWORK_MESSAGE, api } from './api/client'
import { createQueryClient, onMutationError } from './api/queryClient'
import { clearToasts } from './components/Toast'
import { routes } from './routes'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const ORG = {
  id: 7,
  name: 'Northwind',
  website: 'javascript:alert(1)',
  industry: 'Retail',
  notes: null,
  created_at: '2026-12-01T09:00:00',
  updated_at: '2026-12-01T09:00:00',
  contact_count: 3,
  open_deal_count: 2,
}

function answer(url: string) {
  if (url === '/api/organizations') return json([ORG, { ...ORG, id: 8, name: 'Acme', website: 'https://acme.example' }])
  if (url === '/api/organizations/7') return json({ ...ORG, contacts: [], deals: [] })
  if (url === '/api/organizations/99') return json({ error: 'This record no longer exists', fields: {} }, 404)
  return json({ error: 'Not found', fields: {} }, 404)
}

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn((input: RequestInfo | URL) => Promise.resolve(answer(String(input))))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  act(() => clearToasts())
})

/** The ApiError a call fails with; the test fails if the call succeeds. */
const failure = (call: Promise<unknown>): Promise<ApiError> =>
  call.then(
    () => {
      throw new Error('Expected the call to fail')
    },
    (e: ApiError) => e,
  )

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

test('the app opens on the dashboard, and the rail marks it as the current section', () => {
  renderAt('/')
  expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  const rail = screen.getByRole('navigation', { name: 'Sections' })
  expect(within(rail).getAllByRole('link').map((l) => l.textContent)).toEqual([
    'Dashboard',
    'Organizations',
    'Contacts',
    'Deals',
    'Pipeline',
  ])
  expect(within(rail).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  expect(document.title).toBe('Dashboard · Accountable')
})

test('the rail moves between sections', async () => {
  const user = userEvent.setup()
  renderAt('/')
  const rail = screen.getByRole('navigation', { name: 'Sections' })
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline']) {
    await user.click(within(rail).getByRole('link', { name }))
    expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument()
    expect(within(rail).getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    expect(within(rail).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  }
})

test('the organizations table loads from the API; an unsafe website is plain text (S5)', async () => {
  renderAt('/organizations')
  expect(await screen.findByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/7')
  expect(screen.getByText('javascript:alert(1)').closest('a')).toBeNull()
  const safe = screen.getByRole('link', { name: 'acme.example' })
  expect(safe).toHaveAttribute('href', 'https://acme.example/')
  expect(safe).toHaveAttribute('rel', 'noopener noreferrer')
  expect(safe).toHaveAttribute('target', '_blank')
})

test('a deleted or missing record shows "This record no longer exists"', async () => {
  renderAt('/organizations/99')
  expect(await screen.findByRole('heading', { name: 'This record no longer exists' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledTimes(1) // a 404 is not retried
})

test('an address that is not a record id shows the same message without asking the API', () => {
  renderAt('/deals/abc')
  expect(screen.getByRole('heading', { name: 'This record no longer exists' })).toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalled()
})

test('an unknown address shows a page-not-found message', () => {
  renderAt('/nowhere')
  expect(screen.getByRole('heading', { name: 'This page does not exist' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
})

test('the record page shows the record', async () => {
  renderAt('/organizations/7')
  expect(await screen.findByRole('heading', { level: 1, name: 'Northwind' })).toBeInTheDocument()
})

test('the client sends JSON with the JSON content type (S4) and reads the error shape', async () => {
  fetchMock.mockResolvedValueOnce(json({ error: 'Check the highlighted fields', fields: { name: 'Required' } }, 422))
  const error = await failure(api('/organizations', 'POST', { name: '' }))
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('/api/organizations')
  expect(init.headers['Content-Type']).toBe('application/json')
  expect(init.body).toBe('{"name":""}')
  expect(error).toBeInstanceOf(ApiError)
  expect(error.status).toBe(422)
  expect(error.message).toBe('Check the highlighted fields')
  expect(error.fields).toEqual({ name: 'Required' })
})

test('a GET sends no body and no content type', async () => {
  await api('/organizations')
  const [, init] = fetchMock.mock.calls[0]
  expect(init.body).toBeUndefined()
  expect(init.headers['Content-Type']).toBeUndefined()
})

test('an unconfirmed reopen is recognised', async () => {
  fetchMock.mockResolvedValueOnce(json({ error: 'Confirm the reopen', fields: {}, needs_confirmation: 'reopen' }, 409))
  const error = await failure(api('/deals/1/move', 'POST', { stage: 'proposal' }))
  expect(error.needsReopen).toBe(true)
})

test('a server that is down gives a plain message', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  const error = await failure(api('/organizations'))
  expect(error.message).toBe(NETWORK_MESSAGE)
  fetchMock.mockResolvedValueOnce(new Response('Bad gateway', { status: 502 }))
  const proxied = await failure(api('/organizations'))
  expect(proxied.message).toBe(NETWORK_MESSAGE)
})

test('a failed save shows a toast; an unconfirmed reopen does not (spec 2.5)', async () => {
  renderAt('/')
  act(() => onMutationError(new ApiError(500, 'Something went wrong. Try again.')))
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  act(() => clearToasts())
  act(() => onMutationError(new ApiError(409, 'Confirm', {}, 'reopen')))
  act(() => onMutationError(new ApiError(500, 'Quiet'), true))
  await waitFor(() => expect(screen.getByRole('alert')).toBeEmptyDOMElement())
})

test('the toast can be dismissed', async () => {
  const user = userEvent.setup()
  renderAt('/')
  act(() => onMutationError(new ApiError(500, 'Saving failed')))
  await user.click(await screen.findByRole('button', { name: 'Dismiss' }))
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
})
