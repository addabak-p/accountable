import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { columnHelper, DataTable, VIRTUALIZE_AFTER, type DataColumn } from './DataTable'

interface Row {
  id: number
  name: string
  industry: string | null
  value: number
}

const col = columnHelper<Row>()
const columns: DataColumn<Row>[] = [
  col.accessor('name', { header: 'Name', sortFn: 'text' }),
  col.accessor((r) => r.industry ?? undefined, {
    id: 'industry',
    header: 'Industry',
    sortFn: 'text',
    sortUndefined: 'last',
  }),
  col.accessor('value', { header: 'Value', sortFn: 'basic', meta: { numeric: true }, enableGlobalFilter: false }),
]

const ROWS: Row[] = [
  { id: 1, name: 'northwind', industry: 'Retail', value: 30 },
  { id: 2, name: 'Acme', industry: null, value: 5 },
  { id: 3, name: 'Brightwater Dental', industry: 'Health', value: 100 },
  { id: 4, name: 'Corvid Analytics', industry: 'Software', value: 20 },
]

function setup(props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  const user = userEvent.setup()
  render(
    <DataTable
      data={ROWS}
      columns={columns}
      getRowId={(r) => String(r.id)}
      noun={{ one: 'organization', many: 'organizations' }}
      emptyText="No organizations yet."
      {...props}
    />,
  )
  return user
}

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row')
const names = () => bodyRows().map((r) => within(r).getAllByRole('cell')[0].textContent)

test('search matches any text column, ignoring case, as you type (R23)', async () => {
  const user = setup()
  const search = screen.getByRole('searchbox', { name: 'Search organizations' })
  await user.type(search, 'NORTH')
  expect(names()).toEqual(['northwind'])
  await user.clear(search)
  await user.type(search, 'health')
  expect(names()).toEqual(['Brightwater Dental'])
  expect(screen.getByText('Showing 1 of 4 organizations')).toBeInTheDocument()
})

test('a search with no match says so', async () => {
  const user = setup()
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByText('No organizations match “zzz”.')).toBeInTheDocument()
})

test('clicking a heading sorts, and clicking again reverses (R23)', async () => {
  const user = setup()
  const heading = screen.getByRole('button', { name: 'Name' })
  await user.click(heading)
  expect(names()).toEqual(['Acme', 'Brightwater Dental', 'Corvid Analytics', 'northwind']) // ignores case
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
  await user.click(heading)
  expect(names()).toEqual(['northwind', 'Corvid Analytics', 'Brightwater Dental', 'Acme'])
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending')
  // A third click reverses again instead of turning sorting off.
  await user.click(heading)
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
})

test('numbers sort as numbers, smallest first on the first click', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Value' }))
  expect(names()).toEqual(['Acme', 'Corvid Analytics', 'northwind', 'Brightwater Dental'])
})

test('empty values sort last in both directions', async () => {
  const user = setup()
  const heading = screen.getByRole('button', { name: 'Industry' })
  await user.click(heading)
  expect(names().at(-1)).toBe('Acme')
  await user.click(heading)
  expect(names().at(-1)).toBe('Acme')
})

test('clicking a row opens it, but links and buttons inside keep their own action (R24)', async () => {
  const onRowClick = vi.fn()
  const onEdit = vi.fn()
  const user = setup({
    onRowClick,
    rowActions: (r) => (
      <button type="button" onClick={() => onEdit(r.id)}>
        Edit {r.name}
      </button>
    ),
  })
  await user.click(screen.getByText('Corvid Analytics'))
  expect(onRowClick).toHaveBeenCalledWith(ROWS[3])
  await user.click(screen.getByRole('button', { name: 'Edit Acme' }))
  expect(onEdit).toHaveBeenCalledWith(2)
  expect(onRowClick).toHaveBeenCalledTimes(1)
})

test('numeric columns are right-aligned', () => {
  setup()
  expect(screen.getByRole('columnheader', { name: 'Value' })).toHaveClass('num')
  expect(within(bodyRows()[0]).getAllByRole('cell')[2]).toHaveClass('num')
})

test('an empty table says so', () => {
  setup({ data: [] })
  expect(screen.getByText('No organizations yet.')).toBeInTheDocument()
  expect(screen.getByText('0 organizations')).toBeInTheDocument()
})

test('long lists draw only the rows in view, with space for the rest', () => {
  // jsdom has no layout: give every element a 480px viewport, which TanStack Virtual reads.
  const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(480)
  try {
    const many = Array.from({ length: VIRTUALIZE_AFTER + 500 }, (_, i) => ({
      id: i,
      name: `Org ${i}`,
      industry: null,
      value: i,
    }))
    setup({ data: many })
    const drawn = bodyRows()
    // 10 rows fit in 480px, plus the overscan below.
    expect(drawn.length).toBeGreaterThanOrEqual(10)
    expect(drawn.length).toBeLessThan(40)
    expect(within(drawn[0]).getAllByRole('cell')[0]).toHaveTextContent('Org 0')
    // A spacer row (hidden from assistive tech) stands in for the rows not drawn,
    // so the scroll bar is the right size.
    const spacers = document.querySelectorAll('tr.spacer')
    expect(spacers).toHaveLength(1)
    const spacer = spacers[0].querySelector('td')!
    expect(parseInt(spacer.style.height, 10)).toBe((many.length - drawn.length) * 48)
    expect(screen.getByText(`${many.length} organizations`)).toBeInTheDocument()
  } finally {
    height.mockRestore()
  }
})

test('"/" goes to the search box, and the arrow keys move between it and the rows (R47)', async () => {
  const linked: DataColumn<Row>[] = [
    col.accessor('name', {
      header: 'Name',
      sortFn: 'text',
      cell: (c) => <a href={`#${c.row.original.id}`}>{c.getValue()}</a>,
    }),
  ]
  const user = setup({ columns: linked })
  const search = screen.getByRole('searchbox', { name: 'Search organizations' })
  const link = (name: string) => screen.getByRole('link', { name })
  await user.keyboard('/')
  expect(search).toHaveFocus()
  expect(search).toHaveValue('')
  await user.keyboard('{ArrowDown}')
  expect(link('northwind')).toHaveFocus()
  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}')
  expect(link('Corvid Analytics')).toHaveFocus() // the last row
  await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}')
  expect(search).toHaveFocus()
  await user.keyboard('a/b')
  expect(search).toHaveValue('a/b') // typed, not a shortcut
})

test('an arrow key goes to the first row when nothing has focus (R47)', async () => {
  const linked: DataColumn<Row>[] = [
    col.accessor('name', { header: 'Name', sortFn: 'text', cell: (c) => <a href="#x">{c.getValue()}</a> }),
  ]
  const user = setup({ columns: linked })
  expect(document.body).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('link', { name: 'northwind' })).toHaveFocus()
})
