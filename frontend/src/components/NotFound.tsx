import { Link } from 'react-router-dom'
import { usePageTitle } from '../lib/usePageTitle'
import { NOT_FOUND_MESSAGE } from '../api/client'

/** An old link to a deleted record, or a page that doesn't exist (spec 2.4). */
export function NotFound({ record = true }: { record?: boolean }) {
  const title = record ? NOT_FOUND_MESSAGE : 'This page does not exist'
  usePageTitle(title)
  return (
    <div className="not-found">
      <h1>{title}</h1>
      <p>
        {record
          ? 'It may have been deleted. Deleted records are not shown anywhere in the app.'
          : 'Check the address, or go back to the dashboard.'}
      </p>
      <Link to="/" className="btn primary">
        Go to the dashboard
      </Link>
    </div>
  )
}
