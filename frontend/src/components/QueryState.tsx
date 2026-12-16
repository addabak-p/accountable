// Loading and error states for a page's main query. A missing or deleted
// record shows "This record no longer exists" (spec 2.4).
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { isNotFound } from '../api/client'
import { NotFound } from './NotFound'

export function QueryState<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) return <p className="loading">Loading…</p>
  if (query.isError) {
    if (isNotFound(query.error)) return <NotFound />
    return (
      <div className="not-found">
        <h1>This page could not be loaded</h1>
        <p>{query.error.message}</p>
        <button type="button" className="btn primary" onClick={() => query.refetch()}>
          Try again
        </button>
      </div>
    )
  }
  return <>{children(query.data)}</>
}
