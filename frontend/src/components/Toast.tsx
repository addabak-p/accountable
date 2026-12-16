// Toasts at the bottom right (spec 2.5): what just happened, and failed saves.
// A small store, so code outside React (the query client) can raise one.
import { useEffect, useSyncExternalStore } from 'react'
import { Icon } from './Icon'

export type ToastKind = 'info' | 'error'

export interface ToastItem {
  id: number
  kind: ToastKind
  message: string
}

const SHOW_MS = { info: 4000, error: 7000 }

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id)
  emit()
}

function push(kind: ToastKind, message: string): number {
  // The same message twice in a row shows once.
  const same = items.find((t) => t.kind === kind && t.message === message)
  if (same) dismissToast(same.id)
  const id = nextId++
  items = [...items.slice(-2), { id, kind, message }]
  emit()
  return id
}

export const toast = {
  info: (message: string) => push('info', message),
  error: (message: string) => push('error', message),
}

export function clearToasts() {
  items = []
  emit()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function ToastView({ item }: { item: ToastItem }) {
  useEffect(() => {
    const timer = window.setTimeout(() => dismissToast(item.id), SHOW_MS[item.kind])
    return () => window.clearTimeout(timer)
  }, [item.id, item.kind])
  return (
    <div className={`toast ${item.kind}`}>
      <span>{item.message}</span>
      <button type="button" aria-label="Dismiss" onClick={() => dismissToast(item.id)}>
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}

export function Toaster() {
  const current = useSyncExternalStore(subscribe, () => items)
  const info = current.filter((t) => t.kind === 'info')
  const errors = current.filter((t) => t.kind === 'error')
  // Two live regions that are always in the page, so screen readers announce
  // each new message: errors assertively, the rest politely.
  return (
    <div className="toasts">
      <div role="status" aria-live="polite">
        {info.map((t) => (
          <ToastView key={t.id} item={t} />
        ))}
      </div>
      <div role="alert" aria-live="assertive">
        {errors.map((t) => (
          <ToastView key={t.id} item={t} />
        ))}
      </div>
    </div>
  )
}
