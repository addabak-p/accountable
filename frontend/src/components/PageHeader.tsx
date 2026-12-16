import type { ReactNode } from 'react'
import { usePageTitle } from '../lib/usePageTitle'

/** The page title on the left, the main actions on the right (spec 2.5). */
export function PageHeader({
  title,
  sub,
  actions,
  tabTitle,
}: {
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  /** The browser tab title, when `title` isn't plain text. */
  tabTitle?: string
}) {
  usePageTitle(tabTitle ?? (typeof title === 'string' ? title : null))
  return (
    <div className="top">
      <div>
        <h1>{title}</h1>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </div>
  )
}
