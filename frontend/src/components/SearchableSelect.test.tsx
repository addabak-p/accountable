import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { MAX_SHOWN, SearchableSelect, type SelectOption } from './SearchableSelect'

const OPTIONS: SelectOption[] = [
  { value: 1, label: 'Oliver Shaw', hint: 'Northwind', group: 'Northwind' },
  { value: 2, label: 'Jane Smith', hint: 'Northwind', group: 'Northwind' },
  { value: 3, label: 'Priya Nair', hint: 'Halden Logistics', group: 'Other contacts' },
  { value: 4, label: 'Ben Carter', group: 'Other contacts' },
]

function Harness({ options = OPTIONS, initial = null }: { options?: SelectOption[]; initial?: number | null }) {
  const [value, setValue] = useState<number | null>(initial)
  return (
    <>
      <label htmlFor="contact">Main contact</label>
      <SearchableSelect
        id="contact"
        value={value}
        onChange={setValue}
        options={options}
        clearLabel="Clear main contact"
      />
      <output data-testid="value">{String(value)}</output>
    </>
  )
}

test('the button is labelled by its field label', () => {
  render(<Harness />)
  expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('Choose…')
})

test('options keep the given order and groups (concern 4)', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  const options = screen.getAllByRole('option').map((o) => o.textContent)
  expect(options).toEqual(['Oliver ShawNorthwind', 'Jane SmithNorthwind', 'Priya NairHalden Logistics', 'Ben Carter'])
  expect(screen.getByText('Other contacts')).toBeInTheDocument()
})

test('type to filter, arrows to move, Enter to choose', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  const box = screen.getByRole('combobox', { name: 'Search' })
  await waitFor(() => expect(box).toHaveFocus())
  await user.keyboard('north') // matches the hint too
  expect(screen.getAllByRole('option')).toHaveLength(2)
  await user.keyboard('{ArrowDown}{Enter}')
  expect(screen.getByTestId('value')).toHaveTextContent('2')
  expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('Jane Smith')
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveFocus())
})

test('the active option is announced through aria-activedescendant', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  await user.keyboard('{ArrowDown}')
  const box = screen.getByRole('combobox', { name: 'Search' })
  const active = document.getElementById(box.getAttribute('aria-activedescendant')!)
  expect(active).toHaveTextContent('Jane Smith')
})

test('Escape closes without changing the value', async () => {
  const user = userEvent.setup()
  render(<Harness initial={3} />)
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  await user.keyboard('{ArrowDown}{Escape}')
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
  expect(screen.getByTestId('value')).toHaveTextContent('3')
})

test('a choice can be cleared', async () => {
  const user = userEvent.setup()
  render(<Harness initial={1} />)
  await user.click(screen.getByRole('button', { name: 'Clear main contact' }))
  expect(screen.getByTestId('value')).toHaveTextContent('null')
  expect(screen.queryByRole('button', { name: 'Clear main contact' })).not.toBeInTheDocument()
})

test('no matches says so', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  await user.keyboard('zzz')
  expect(screen.getByText('No matches')).toBeInTheDocument()
})

test('a long list shows the first matches and asks you to keep typing', async () => {
  const user = userEvent.setup()
  const many = Array.from({ length: 5000 }, (_, i) => ({ value: i, label: `Contact ${i}` }))
  render(<Harness options={many} />)
  await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
  expect(screen.getAllByRole('option')).toHaveLength(MAX_SHOWN)
  expect(screen.getByText(`Showing ${MAX_SHOWN} of 5000. Type to narrow the list.`)).toBeInTheDocument()
  await user.keyboard('Contact 4999')
  expect(screen.getAllByRole('option')).toHaveLength(1)
})
