// Modal dialog on Radix: it traps focus, closes with Escape and returns focus
// to the button that opened it (R50). Pass `returnFocusTo` when that button
// may be gone by the time the dialog closes (a reopened card, for example).
import * as RadixDialog from '@radix-ui/react-dialog'
import { useRef, type ReactNode, type RefObject } from 'react'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  /** One plain line under the title. Leave it out when the body explains itself. */
  description?: ReactNode
  children?: ReactNode
  wide?: boolean
  returnFocusTo?: RefObject<HTMLElement | null>
  /** Element to focus first, instead of the first focusable one. */
  initialFocus?: RefObject<HTMLElement | null>
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
  returnFocusTo,
  initialFocus,
}: DialogProps) {
  // Radix returns focus only to its own Dialog.Trigger. Our dialogs are opened
  // from ordinary buttons (row actions, menus), so remember what had focus
  // when the dialog opened and go back to it on close.
  const opener = useRef<HTMLElement | null>(null)
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="scrim" />
        <RadixDialog.Content
          className={wide ? 'dialog wide' : 'dialog'}
          // Radix warns when there is no description; say explicitly that there isn't one.
          {...(description ? {} : { 'aria-describedby': undefined })}
          onOpenAutoFocus={(event) => {
            // Runs before focus moves in, so the active element is still the opener.
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
            if (initialFocus?.current) {
              event.preventDefault()
              initialFocus.current.focus()
            }
          }}
          onCloseAutoFocus={(event) => {
            const target = returnFocusTo?.current ?? opener.current
            opener.current = null
            if (target && target.isConnected) {
              event.preventDefault()
              target.focus()
            }
          }}
        >
          <RadixDialog.Title className="dialog-title">{title}</RadixDialog.Title>
          {description ? (
            <RadixDialog.Description className="dialog-desc">{description}</RadixDialog.Description>
          ) : null}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

export const DialogClose = RadixDialog.Close
