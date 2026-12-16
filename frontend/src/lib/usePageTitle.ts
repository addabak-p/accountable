import { useEffect } from 'react'

/** Sets the browser tab title: "Contacts · Accountable". */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : 'Accountable'
  }, [title])
}
