import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { EmptyState, TableCard, TableState } from '@/components/common'
import { ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, SearchIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export interface DataColumn<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** When set, the header sorts the loaded rows by this value. */
  sortValue?: (row: T) => string | number
  align?: 'right'
  /** Hidden on a phone, shown from the md breakpoint up. */
  desktop?: boolean
}

export const PAGE_SIZE = 10

export function listQuery(
  page: number,
  q: string,
  extra: Record<string, string | undefined> = {},
): string {
  const params = new URLSearchParams()
  params.set('limit', String(PAGE_SIZE))
  params.set('offset', String((page - 1) * PAGE_SIZE))
  if (q) params.set('q', q)
  for (const [name, value] of Object.entries(extra)) {
    if (value) params.set(name, value)
  }
  return params.toString()
}

interface DataTableProps<T> {
  rows: T[]
  columns: DataColumn<T>[]
  loading: boolean
  empty: ReactNode
  onRow: (row: T) => void
  /** Text searched across, including fields the table does not show. */
  haystack: (row: T) => string
  searchLabel?: string
  rowKey: (row: T) => string
  /** Status filters and other controls, shown beside search. */
  filters?: ReactNode
  /** Page actions, such as creating a record, shown at the end of the bar. */
  actions?: ReactNode
  /** Rows available across every page. When set with onPageChange, `rows` is the current page. */
  total?: number
  page?: number
  onPageChange?: (page: number) => void
  /** Server search. Called after the user pauses typing, with the trimmed query. */
  onQueryChange?: (query: string) => void
}

export function DataTable<T>({
  rows,
  columns,
  loading,
  empty,
  onRow,
  haystack,
  searchLabel = 'Search',
  rowKey,
  filters,
  actions,
  total,
  page = 1,
  onPageChange,
  onQueryChange,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('')
  const [clientPage, setClientPage] = useState(1)
  const [sort, setSort] = useState<{ id: string; dir: 'asc' | 'desc' } | null>(null)
  const serverPaged = onPageChange !== undefined
  const onQueryChangeRef = useRef(onQueryChange)
  onQueryChangeRef.current = onQueryChange
  const skipQuery = useRef(true)

  useEffect(() => {
    if (skipQuery.current) {
      skipQuery.current = false
      return
    }
    setClientPage(1)
    const timer = setTimeout(() => onQueryChangeRef.current?.(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  const sorted = useMemo(() => {
    const needle = query.trim().toLowerCase()
    let next =
      serverPaged || !needle
        ? rows
        : rows.filter((row) => haystack(row).toLowerCase().includes(needle))
    const column = columns.find((item) => item.id === sort?.id && item.sortValue)
    if (sort && column?.sortValue) {
      const value = column.sortValue
      const dir = sort.dir === 'asc' ? 1 : -1
      next = [...next].sort((a, b) => {
        const left = value(a)
        const right = value(b)
        const compared =
          typeof left === 'number' && typeof right === 'number'
            ? left - right
            : String(left).localeCompare(String(right))
        return compared * dir
      })
    }
    return next
  }, [rows, query, sort, columns, haystack, serverPaged])

  const currentPage = serverPaged ? page : clientPage
  const rowTotal = serverPaged ? (total ?? rows.length) : sorted.length
  const pageCount = Math.max(1, Math.ceil(rowTotal / PAGE_SIZE))
  const shown = serverPaged
    ? sorted
    : sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  useEffect(() => {
    if (currentPage > pageCount) {
      if (serverPaged) onPageChange?.(pageCount)
      else setClientPage(pageCount)
    }
  }, [currentPage, pageCount, serverPaged, onPageChange])

  function changePage(next: number) {
    if (serverPaged) onPageChange?.(next)
    else setClientPage(next)
  }

  function toggleSort(id: string) {
    setSort((current) => {
      if (current?.id !== id) return { id, dir: 'asc' }
      if (current.dir === 'asc') return { id, dir: 'desc' }
      return null
    })
  }

  const searching = query.trim().length > 0

  return (
    <TableCard>
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={searchLabel}
            placeholder={searchLabel}
            className="h-9 pl-10 text-[15px]"
          />
        </div>
        {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}
        {actions ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                key={column.id}
                className={cn(
                  column.desktop && 'hidden md:table-cell',
                  column.align === 'right' && 'text-right',
                )}
                aria-sort={
                  sort?.id === column.id
                    ? sort.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : column.sortValue
                      ? 'none'
                      : undefined
                }
              >
                {column.sortValue ? (
                  <button
                    type="button"
                    className={cn(
                      'inline-flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground',
                      column.align === 'right' && 'ml-auto',
                    )}
                    onClick={() => toggleSort(column.id)}
                  >
                    {column.header}
                    {sort?.id === column.id ? (
                      sort.dir === 'asc' ? (
                        <ChevronUpIcon className="size-4" />
                      ) : (
                        <ChevronDownIcon className="size-4" />
                      )
                    ) : (
                      <ChevronDownIcon className="size-4 opacity-0" />
                    )}
                  </button>
                ) : (
                  column.header
                )}
              </TableHead>
            ))}
            <TableHead className="w-10">
              <span className="sr-only">Open</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {shown.length === 0 ? (
          <TableState
            loading={loading && rows.length === 0}
            columns={columns.length + 1}
            empty={
              searching ? (
                <EmptyState icon={SearchIcon} title="No matches">
                  Nothing in this list matches “{query.trim()}”.
                </EmptyState>
              ) : (
                empty
              )
            }
          />
        ) : (
          <TableBody>
            {shown.map((row) => (
              <TableRow
                key={rowKey(row)}
                className="cursor-pointer"
                tabIndex={0}
                onClick={() => onRow(row)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onRow(row)
                  }
                }}
              >
                {columns.map((column) => (
                  <TableCell
                    key={column.id}
                    className={cn(
                      column.desktop && 'hidden md:table-cell',
                      column.align === 'right' && 'text-right',
                    )}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
                <TableCell className="w-10 text-muted-foreground">
                  <ChevronRightIcon className="size-4" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        )}
      </Table>
      {rowTotal > PAGE_SIZE ? (
        <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
          <p className="text-caption text-muted-foreground">
            {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(rowTotal, currentPage * PAGE_SIZE)} of{' '}
            {rowTotal}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={currentPage <= 1}
              onClick={() => changePage(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={currentPage >= pageCount}
              onClick={() => changePage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </TableCard>
  )
}
