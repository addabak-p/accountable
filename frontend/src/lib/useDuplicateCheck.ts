// R10: warn about a duplicate when the field loses focus, and make sure the
// warning has been seen before saving. If the first anyone hears of it is on
// submit (Enter in the field, or a click straight on the button), that save
// stops with the warning showing, and saving again goes ahead.
import { useEffect, useRef, useState, type FocusEvent } from 'react'

export function useDuplicateCheck<T>(fetchDuplicates: (text: string) => Promise<T[]>) {
  const [duplicate, setDuplicate] = useState<T | null>(null)
  const [stopped, setStopped] = useState(false)
  /** The text the warning on screen is about. */
  const warnedFor = useRef<string | null>(null)
  const latest = useRef(0)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  function clear() {
    latest.current += 1 // An answer still on its way is about the old text.
    warnedFor.current = null
    setDuplicate(null)
    setStopped(false)
  }

  async function check(text: string): Promise<boolean> {
    const mine = ++latest.current
    let found: T | null = null
    try {
      found = (await fetchDuplicates(text))[0] ?? null
    } catch {
      // A warning only: a failed check never blocks saving.
    }
    if (mine === latest.current && mounted.current) {
      warnedFor.current = found ? text : null
      setDuplicate(found)
    }
    return found !== null
  }

  return {
    duplicate,
    /** A save was stopped to show the warning; the next one goes ahead. */
    stopped,
    /** Call when the text changes. */
    clear,
    onBlur(event: FocusEvent<HTMLInputElement>) {
      const text = event.target.value.trim()
      // Going straight to the save button: the submit does the check, so the
      // warning can't appear between the press and the click and go unseen.
      const next = event.relatedTarget
      if (next instanceof HTMLButtonElement && next.type === 'submit') return
      if (text && text !== warnedFor.current) void check(text)
    },
    /** On submit: true to go ahead and save, false if it stopped to show the warning. */
    async readyToSave(value: string): Promise<boolean> {
      const text = value.trim()
      if (!text || text === warnedFor.current) return true
      const found = await check(text)
      if (!mounted.current) return false // Cancelled while checking.
      setStopped(found)
      return !found
    },
  }
}
