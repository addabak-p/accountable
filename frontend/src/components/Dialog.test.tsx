import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { expect, test, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog, DialogClose } from './Dialog'

function Harness({ withReturnTarget = false }: { withReturnTarget?: boolean }) {
  const [open, setOpen] = useState(false)
  const target = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      <button type="button" ref={target}>
        Card
      </button>
      <button type="button">Outside</button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Reopen Acme Rollout?"
        description="It will move from Won to Proposal."
        returnFocusTo={withReturnTarget ? target : undefined}
      >
        <label htmlFor="d">New expected close date</label>
        <input id="d" />
        <DialogClose asChild>
          <button type="button">Cancel</button>
        </DialogClose>
        <button type="button">Reopen deal</button>
      </Dialog>
    </>
  )
}

test('the dialog is named by its title and described by its line', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'Open dialog' }))
  const dialog = screen.getByRole('dialog', { name: 'Reopen Acme Rollout?' })
  expect(dialog).toHaveAccessibleDescription('It will move from Won to Proposal.')
})

test('focus moves into the dialog and Tab stays inside it (R50)', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'Open dialog' }))
  const dialog = screen.getByRole('dialog')
  await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
  expect(screen.getByLabelText('New expected close date')).toHaveFocus()

  // Forward past the last button wraps to the first field, and back again.
  await user.tab()
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Reopen deal' })).toHaveFocus()
  await user.tab()
  expect(screen.getByLabelText('New expected close date')).toHaveFocus()
  await user.tab({ shift: true })
  expect(screen.getByRole('button', { name: 'Reopen deal' })).toHaveFocus()
})

test('Escape closes the dialog and focus returns to the button that opened it (R50)', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const opener = screen.getByRole('button', { name: 'Open dialog' })
  await user.click(opener)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(opener).toHaveFocus()
})

test('Cancel closes it and returns focus too', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const opener = screen.getByRole('button', { name: 'Open dialog' })
  await user.click(opener)
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(opener).toHaveFocus()
})

test('focus can be sent somewhere else on close, such as back to a card (R50)', async () => {
  const user = userEvent.setup()
  render(<Harness withReturnTarget />)
  await user.click(screen.getByRole('button', { name: 'Open dialog' }))
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Card' })).toHaveFocus()
})

test('the rest of the page is hidden from assistive tech while it is open', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'Open dialog' }))
  expect(screen.queryByRole('button', { name: 'Outside' })).not.toBeInTheDocument()
})

function ConfirmHarness({ onConfirm }: { onConfirm: () => Promise<unknown> }) {
  const [open, setOpen] = useState(true)
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="Delete Acme Rollout?"
      lines={['It has 4 activities, which will be deleted too.', 'This deal is still open.']}
      confirmLabel="Delete deal"
      danger
      onConfirm={onConfirm}
    />
  )
}

test('the confirm dialog lists each consequence and names its action', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn().mockResolvedValue(undefined)
  render(<ConfirmHarness onConfirm={onConfirm} />)
  const dialog = screen.getByRole('dialog', { name: 'Delete Acme Rollout?' })
  expect(dialog).toHaveTextContent('It has 4 activities, which will be deleted too.')
  expect(dialog).toHaveTextContent('This deal is still open.')
  const button = screen.getByRole('button', { name: 'Delete deal' })
  expect(button).toHaveClass('danger')
  await user.click(button)
  expect(onConfirm).toHaveBeenCalledOnce()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('a failed confirm keeps the dialog open', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn().mockRejectedValue(new Error('Something went wrong. Try again.'))
  render(<ConfirmHarness onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Delete deal' }))
  expect(onConfirm).toHaveBeenCalledOnce()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete deal' })).toBeEnabled()
})
