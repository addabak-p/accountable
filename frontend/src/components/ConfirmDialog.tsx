// "Are you sure" dialog (R17, spec 2.5): the title asks the question, the
// body lists what else will happen as short lines, and the confirm button
// says what it does ("Delete contact"). Delete buttons are Raspberry.
import { useState, type ReactNode, type RefObject } from 'react'
import { Dialog, DialogClose } from './Dialog'

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  /** Each line is one consequence. Empty while the facts are still loading. */
  lines?: ReactNode[]
  loading?: boolean
  /** The confirm button can't be used, such as when the consequences aren't known. */
  blocked?: boolean
  confirmLabel: string
  danger?: boolean
  /** Close happens after this resolves; if it throws, the dialog stays open (the error shows as a toast). */
  onConfirm: () => Promise<unknown> | void
  returnFocusTo?: RefObject<HTMLElement | null>
  children?: ReactNode
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  lines = [],
  loading = false,
  blocked = false,
  confirmLabel,
  danger = false,
  onConfirm,
  returnFocusTo,
  children,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false)

  async function confirm() {
    setBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      // The query client has shown the error; keep the dialog so the user can retry or cancel.
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={title}
      returnFocusTo={returnFocusTo}
    >
      {loading ? (
        <p className="loading">Checking what else this affects…</p>
      ) : lines.length ? (
        <ul className="consequences">
          {lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : null}
      {children}
      <div className="btns">
        <DialogClose asChild>
          <button type="button" className="btn quiet" disabled={busy}>
            Cancel
          </button>
        </DialogClose>
        <button
          type="button"
          className={danger ? 'btn danger' : 'btn primary'}
          onClick={confirm}
          disabled={busy || loading || blocked}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
