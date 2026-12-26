// A failed refresh must not replace a page that is already showing: the page
// holds open forms, and what was typed in them would be lost.
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test } from 'vitest'
import { api } from '../api/client'
import { createQueryClient } from '../api/queryClient'
import { fakeApi, json } from '../test-utils'
import { QueryState } from './QueryState'
import { clearToasts, Toaster } from './Toast'

beforeEach(() => clearToasts())

function setup(answer: () => Response) {
  fakeApi(answer)
  const client = createQueryClient()
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
  function Page() {
    const query = useQuery({ queryKey: ['thing'], queryFn: () => api<{ name: string }>('/thing') })
    return (
      <QueryState query={query}>
        {(data) => (
          <>
            <h1>{data.name}</h1>
            <input aria-label="Notes" />
          </>
        )}
      </QueryState>
    )
  }
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Page />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
  return { refresh: () => act(() => client.invalidateQueries()) }
}

test('a failed refresh keeps the page and what was typed, and says so once', async () => {
  let up = true
  const { refresh } = setup(() => (up ? json({ name: 'Acme' }) : json({ error: 'Down' }, 500)))
  await screen.findByRole('heading', { name: 'Acme' })
  await userEvent.type(screen.getByLabelText('Notes'), 'typed')

  up = false
  await refresh()
  await refresh()
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent("Couldn't refresh this page"))
  expect(screen.getAllByText(/Couldn't refresh this page/)).toHaveLength(1)
  expect(screen.getByRole('heading', { name: 'Acme' })).toBeInTheDocument()
  expect(screen.getByLabelText('Notes')).toHaveValue('typed')
})

test('a page that never loaded shows the error, and Try again loads it', async () => {
  let up = false
  setup(() => (up ? json({ name: 'Acme' }) : json({ error: 'Down' }, 500)))
  await screen.findByRole('heading', { name: 'This page could not be loaded' })
  expect(screen.getByText('Down')).toBeInTheDocument()
  up = true
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Acme' })).toBeInTheDocument()
})

test('a record deleted elsewhere still says it no longer exists', async () => {
  let there = true
  const { refresh } = setup(() =>
    there ? json({ name: 'Acme' }) : json({ error: 'This record no longer exists' }, 404),
  )
  await screen.findByRole('heading', { name: 'Acme' })
  there = false
  await refresh()
  expect(await screen.findByRole('heading', { name: 'This record no longer exists' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
})
