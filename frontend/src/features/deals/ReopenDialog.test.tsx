import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { expect, test, vi } from 'vitest'
import { ReopenDialog, type ReopenRequest } from './ReopenDialog'

function Harness({ onConfirm }: { onConfirm: (date: string | null) => void }) {
  const [request, setRequest] = useState<ReopenRequest | null>(null)
  const card = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" ref={card}>
        Acme Rollout card
      </button>
      <button type="button" onClick={() => setRequest({ dealName: 'Acme Rollout', from: 'won', to: 'proposal' })}>
        Move to Proposal
      </button>
      <ReopenDialog
        request={request}
        returnFocusTo={card}
        onCancel={() => setRequest(null)}
        onConfirm={(date) => {
          onConfirm(date)
          setRequest(null)
        }}
      />
    </>
  )
}

test('the dialog says what will happen, in the words of R15', async () => {
  const user = userEvent.setup()
  render(<Harness onConfirm={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Move to Proposal' }))
  const dialog = screen.getByRole('dialog', { name: 'Reopen Acme Rollout?' })
  expect(dialog).toHaveAccessibleDescription('It will move from Won to Proposal, and its close date will be cleared.')
  expect(screen.getByLabelText('New expected close date (optional)')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Reopen deal' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeVisible()
})

test('Cancel changes nothing and returns focus to the card (R15, R50)', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  render(<Harness onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Move to Proposal' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(onConfirm).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Acme Rollout card' })).toHaveFocus()
})

test('Escape cancels too, with focus back on the card (R50)', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  render(<Harness onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Move to Proposal' }))
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(onConfirm).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Acme Rollout card' })).toHaveFocus()
})

test('Reopen deal confirms with no date, or with the date given', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  render(<Harness onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Move to Proposal' }))
  await user.click(screen.getByRole('button', { name: 'Reopen deal' }))
  expect(onConfirm).toHaveBeenLastCalledWith(null)
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  await user.click(screen.getByRole('button', { name: 'Move to Proposal' }))
  await user.type(screen.getByLabelText('New expected close date (optional)'), '2027-02-26')
  await user.keyboard('{Enter}')
  expect(onConfirm).toHaveBeenLastCalledWith('2027-02-26')
})
