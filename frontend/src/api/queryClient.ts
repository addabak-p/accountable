import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from '../components/Toast'
import { ApiError, isNotFound } from './client'

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: Error
    // A mutation that shows its own error (the board's rollback, for example) sets meta.silent.
    mutationMeta: { silent?: boolean }
  }
}

/** A failed save shows a toast (spec 2.5). An unconfirmed reopen isn't a failure: the dialog handles it. */
export function onMutationError(error: Error, silent = false) {
  if (silent) return
  if (error instanceof ApiError && error.needsReopen) return
  toast.error(error.message || 'Something went wrong. Try again.')
}

export const REFRESH_FAILED = "Couldn't refresh this page, so it may be out of date."

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      // With nothing loaded yet, the page itself shows the error (QueryState).
      onError: (error, query) => {
        if (query.state.data !== undefined && !isNotFound(error)) toast.error(REFRESH_FAILED)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _vars, _context, mutation) => onMutationError(error, mutation.meta?.silent),
    }),
    defaultOptions: {
      queries: {
        // A missing or deleted record won't appear by asking again.
        retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
        // refetchOnWindowFocus stays on (TanStack's default): each browser tab keeps its
        // own data, so a board left open in another tab catches up when you come back to it.
      },
      mutations: { retry: false },
    },
  })
}
