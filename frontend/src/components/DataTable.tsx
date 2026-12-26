// The table used by Organizations, Contacts and Deals (R23, R24, spec 2.5):
// a search box over every text column (any case, as you type), sortable
// headings (click again to reverse), a sticky header, 48px rows, and row
// actions that show on hover and keyboard focus. Long lists are virtualized,
// so 5,000 rows search and sort within 100 ms (R7).
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { hasModifier, useArrowStart, useSlashToSearch } from '../lib/keyboard'
import { Icon } from './Icon'

export interface DataColumnMeta {
  /** Numbers, money and dates: right-aligned, JetBrains Mono (spec 2.5). */
  numeric?: boolean
}

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  columnMeta: {} as DataColumnMeta,
})

export type DataFeatures = typeof dataTableFeatures

export const columnHelper = <T extends RowData>() => createColumnHelper<DataFeatures, T>()

/** One column of a table whose columns hold different types of value, typed as the library's column helper does. */
export type DataColumn<T extends RowData> = ReturnType<ReturnType<typeof columnHelper<T>>['columns']>[number]

// Above this many rows only the rows on screen are drawn. Measured on
// seed:large in the development build (what `npm run dev` serves): drawing
// 128 organization rows at once took 105 ms, over R7's 100 ms; a virtualized
// table draws about 40 rows (visible plus overscan) whatever the count.
export const VIRTUALIZE_AFTER = 50
const ROW_HEIGHT = 48

const SORT_DISPLAY = {
  none: { ariaSort: undefined, icon: 'sort' },
  asc: { ariaSort: 'ascending', icon: 'chevronUp' },
  desc: { ariaSort: 'descending', icon: 'chevronDown' },
} as const

export interface DataTableProps<T extends RowData> {
  data: T[]
  columns: DataColumn<T>[]
  getRowId: (row: T) => string
  /** "organizations": used for the search label and the row count. */
  noun: { one: string; many: string }
  initialSort?: SortingState
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  /** Shown when there are no records at all. */
  emptyText: string
  /** Filters or buttons next to the search box. */
  tools?: ReactNode
}

export function DataTable<T extends RowData>({
  data,
  columns,
  getRowId,
  noun,
  initialSort = [],
  onRowClick,
  rowActions,
  emptyText,
  tools,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort)
  const [globalFilter, setGlobalFilter] = useState('')
  const searchId = useId()

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId: (row) => getRowId(row),
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: 'includesString',
    enableSortingRemoval: false,
    sortDescFirst: false,
  })

  const rows = table.getRowModel().rows
  const scrollRef = useRef<HTMLDivElement>(null)
  const virtual = rows.length > VIRTUALIZE_AFTER
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: 12,
    enabled: virtual,
  })

  const items = virtual ? virtualizer.getVirtualItems() : null
  const shown = items ? items.map((item) => rows[item.index]) : rows
  const padTop = items?.[0]?.start ?? 0
  const padBottom = items?.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0
  const columnCount = table.getAllLeafColumns().length + (rowActions ? 1 : 0)

  function onClick(event: MouseEvent<HTMLTableRowElement>, row: T) {
    // Links and buttons inside the row do their own thing.
    if ((event.target as HTMLElement).closest('a, button, input, [role="menu"]')) return
    onRowClick?.(row)
  }

  // Up and Down move between the rows' links, and Down goes from the search box
  // to the first row. A row outside the drawn range is scrolled to first.
  function focusRow(index: number) {
    if (index < 0 || index >= rows.length) return
    if (virtual) virtualizer.scrollToIndex(index, { align: 'auto' })
    let tries = 0
    const attempt = () => {
      const link = scrollRef.current?.querySelector<HTMLElement>(`tr[data-index="${index}"] a`)
      if (link) link.focus()
      else if (tries++ < 10) requestAnimationFrame(attempt)
    }
    attempt()
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'ArrowDown' || hasModifier(event)) return
    event.preventDefault()
    focusRow(0)
  }

  function onRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || hasModifier(event)) return
    event.preventDefault()
    const next = Number(event.currentTarget.dataset.index) + (event.key === 'ArrowDown' ? 1 : -1)
    if (next < 0) searchRef.current?.focus()
    else focusRow(next)
  }

  const searchRef = useRef<HTMLInputElement>(null)
  useSlashToSearch(searchRef)
  useArrowStart(() => focusRow(0))

  return (
    <div className="table-panel">
      <div className="table-tools">
        <div className="search" role="search">
          <Icon name="search" size={16} />
          <label htmlFor={searchId} className="visually-hidden">
            Search {noun.many}
          </label>
          <input
            id={searchId}
            ref={searchRef}
            type="search"
            placeholder={`Search ${noun.many}`}
            value={globalFilter}
            onChange={(e) => {
              setGlobalFilter(e.target.value)
              if (scrollRef.current) scrollRef.current.scrollTop = 0
            }}
            onKeyDown={onSearchKeyDown}
            autoComplete="off"
          />
          <kbd aria-hidden="true">/</kbd>
        </div>
        {tools}
        <span className="count" aria-live="polite">
          {countText(rows.length, data.length, noun, globalFilter !== '')}
        </span>
      </div>
      <div className="table-scroll" ref={scrollRef}>
        <table className="data">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const column = header.column
                  const { ariaSort, icon } = SORT_DISPLAY[column.getIsSorted() || 'none']
                  const numeric = column.columnDef.meta?.numeric
                  return (
                    <th key={header.id} className={numeric ? 'num' : undefined} aria-sort={ariaSort} scope="col">
                      {header.isPlaceholder ? null : column.getCanSort() ? (
                        <button type="button" className="sort" onClick={column.getToggleSortingHandler()}>
                          <table.FlexRender header={header} />
                          <Icon name={icon} size={13} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  )
                })}
                {rowActions ? (
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                ) : null}
              </tr>
            ))}
          </thead>
          <tbody>
            <SpacerRow height={padTop} columns={columnCount} />
            {shown.map((row, i) => (
              <tr
                key={row.id}
                data-index={items ? items[i].index : i}
                className="row"
                onClick={(e) => onClick(e, row.original)}
                onKeyDown={onRowKeyDown}
              >
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className={cell.column.columnDef.meta?.numeric ? 'num' : undefined}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
                {rowActions ? (
                  <td className="row-actions">
                    <span className="acts">{rowActions(row.original)}</span>
                  </td>
                ) : null}
              </tr>
            ))}
            <SpacerRow height={padBottom} columns={columnCount} />
          </tbody>
        </table>
        {rows.length === 0 ? (
          <p className="empty">{data.length === 0 ? emptyText : `No ${noun.many} match “${globalFilter}”.`}</p>
        ) : null}
      </div>
    </div>
  )
}

function countText(shown: number, total: number, noun: DataTableProps<never>['noun'], filtering: boolean): string {
  const all = `${total} ${total === 1 ? noun.one : noun.many}`
  return filtering && shown !== total ? `Showing ${shown} of ${all}` : all
}

/** Stands in for the rows that aren't drawn, so the scroll bar has the right length. */
function SpacerRow({ height, columns }: { height: number; columns: number }) {
  if (height <= 0) return null
  return (
    <tr className="spacer" aria-hidden="true">
      <td colSpan={columns} style={{ height }} />
    </tr>
  )
}
