// Page-wide keys (R35, R47, R54): "/" goes to the page's search box, and an
// arrow key starts keyboard use when nothing on the page has focus yet.
import { useEffect, useRef, type RefObject } from 'react'

/** `/` and the arrows are for typing or choosing when focus is already in a field. */
const typingIn = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

const dialogOpen = () => document.querySelector('[role="dialog"], [role="menu"]') !== null

/** Alt+Left is the browser's Back, for example: leave key combinations alone. */
export const hasModifier = (e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean }) => e.ctrlKey || e.metaKey || e.altKey

function usePageKey(handle: (e: KeyboardEvent) => void) {
  const latest = useRef(handle)
  latest.current = handle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.defaultPrevented && !hasModifier(e) && !dialogOpen()) latest.current(e)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}

/** "/" focuses the page's search box. */
export function useSlashToSearch(input: RefObject<HTMLInputElement | null>) {
  usePageKey((e) => {
    if (e.key !== '/' || typingIn(document.activeElement)) return
    e.preventDefault()
    input.current?.focus()
  })
}

/**
 * Run `start` on an arrow key when nothing has focus: after the page opens, or
 * after a click on empty space, which leaves focus on the body or on <main>.
 */
export function useArrowStart(start: () => void) {
  usePageKey((e) => {
    const at = document.activeElement
    if (!e.key.startsWith('Arrow') || (at !== null && at !== document.body && at.tagName !== 'MAIN')) return
    e.preventDefault()
    start()
  })
}
