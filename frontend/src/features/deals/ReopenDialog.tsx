// R15: moving a Won or Lost deal to an open stage asks first, and offers an
// optional new expected close date. Cancel changes nothing.
import { useId, useState, type FormEvent, type RefObject } from 'react'
import { Dialog, DialogClose } from '../../components/Dialog'
import { stageName, type StageKey } from '../../lib/stages'

export interface ReopenRequest {
  dealName: string
  from: StageKey
  to: StageKey
}

export interface ReopenDialogProps {
  request: ReopenRequest | null
  /** Called with the new close date, or null to leave the deal with no close date. */
  onConfirm: (newCloseDate: string | null) => Promise<unknown> | void
  onCancel: () => void
  /** Where focus goes when the dialog closes, such as the card that was moved (R50). */
  returnFocusTo?: RefObject<HTMLElement | null>
}

export function ReopenDialog({ request, onConfirm, onCancel, returnFocusTo }: ReopenDialogProps) {
  const open = request !== null
  // Keep the last request while the dialog animates closed.
  const [last, setLast] = useState(request)
  if (request && request !== last) setLast(request)
  const shown = request ?? last

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onCancel()}
      title={shown ? `Reopen ${shown.dealName}?` : 'Reopen deal?'}
      description={
        shown
          ? `It will move from ${stageName(shown.from)} to ${stageName(shown.to)}, and its close date will be cleared.`
          : undefined
      }
      returnFocusTo={returnFocusTo}
    >
      {open ? <ReopenBody onConfirm={onConfirm} /> : null}
    </Dialog>
  )
}

function ReopenBody({ onConfirm }: { onConfirm: ReopenDialogProps['onConfirm'] }) {
  const id = useId()
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)

  async function confirm(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await onConfirm(date || null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={confirm}>
      <div className="field">
        <label htmlFor={`${id}-date`}>
          New expected close date<span className="optional"> (optional)</span>
        </label>
        <input
          id={`${id}-date`}
          className="mono"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-describedby={`${id}-help`}
        />
        <span className="help" id={`${id}-help`}>
          Leave it empty and the deal shows “No close date”.
        </span>
      </div>
      <div className="btns">
        <DialogClose asChild>
          <button type="button" className="btn quiet" disabled={busy}>
            Cancel
          </button>
        </DialogClose>
        <button type="submit" className="btn info" disabled={busy}>
          Reopen deal
        </button>
      </div>
    </form>
  )
}
