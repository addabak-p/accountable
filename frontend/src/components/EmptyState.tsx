import type { ReactNode } from 'react'

/** A short plain line, such as "No deals at this stage" (spec 2.5). */
export function EmptyState({ children, large, action }: { children: ReactNode; large?: boolean; action?: ReactNode }) {
  return (
    <div className={large ? 'empty large' : 'empty'}>
      <p style={{ margin: 0 }}>{children}</p>
      {action ? <div style={{ marginTop: 14 }}>{action}</div> : null}
    </div>
  )
}
