import { type FormEvent, useState } from 'react'
import { EmptyState, LoadError } from '@/components/common'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import { ReceiptIcon, XIcon } from '@/components/icons'
import { DetailRows, RecordSheet } from '@/components/record-sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { get, type LedgerRow, type ListPage } from '@/lib/api'
import { dateTime, ghs, label } from '@/lib/format'
import { useDialogTarget, useLoad } from '@/lib/hooks'
import { cn } from '@/lib/utils'

const columns: DataColumn<LedgerRow>[] = [
  {
    id: 'rider',
    header: 'Rider',
    sortValue: (row) => row.full_name ?? row.rider_id,
    cell: (row) => row.full_name ?? row.rider_id.slice(0, 8),
  },
  {
    id: 'type',
    header: 'Type',
    desktop: true,
    sortValue: (row) => row.type,
    cell: (row) => label(row.type),
  },
  {
    id: 'amount',
    header: 'Amount',
    align: 'right',
    sortValue: (row) => Number(row.amount),
    cell: (row) => (
      <span
        className={cn('tabular-nums', Number(row.amount) < 0 ? 'text-destructive' : 'text-brand')}
      >
        {ghs(row.amount)}
      </span>
    ),
  },
]

export function LedgerPage() {
  const [draft, setDraft] = useState('')
  const [riderId, setRiderId] = useState('')
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(
    () =>
      get<ListPage<LedgerRow>>(
        `/admin/ledger?${listQuery(page, q, { riderId: riderId || undefined })}`,
      ),
    `${riderId}:${page}:${q}`,
  )
  const sheet = useDialogTarget<LedgerRow>()
  const entry = sheet.target

  function apply(event: FormEvent) {
    event.preventDefault()
    setRiderId(draft.trim())
    setPage(1)
  }

  return (
    <>
      {error ? <LoadError message={error} onRetry={() => void reload()} /> : null}
      <DataTable
        rows={data?.rows ?? []}
        total={data?.total ?? 0}
        page={page}
        onPageChange={setPage}
        onQueryChange={(next) => {
          setQ(next)
          setPage(1)
        }}
        columns={columns}
        loading={loading}
        filters={
          <form className="flex items-center gap-2" onSubmit={apply}>
            <Input
              className="h-9 w-44 text-[15px] sm:w-56"
              aria-label="Rider id"
              placeholder="Filter by rider id"
              value={draft}
              maxLength={36}
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button size="sm" variant="secondary" type="submit">
              Filter
            </Button>
            {riderId ? (
              <Button
                size="sm"
                variant="ghost"
                type="button"
                onClick={() => {
                  setDraft('')
                  setRiderId('')
                  setPage(1)
                }}
              >
                <XIcon />
                Clear
              </Button>
            ) : null}
          </form>
        }
        rowKey={(row) => row.id}
        searchLabel="Search ledger"
        haystack={(row) => `${row.full_name ?? ''} ${row.type} ${row.note ?? ''} ${row.rider_id}`}
        onRow={sheet.show}
        empty={
          <EmptyState icon={ReceiptIcon} title="No ledger entries">
            {riderId ? 'This rider has no wallet movements.' : 'Wallet movements show up here.'}
          </EmptyState>
        }
      />

      <RecordSheet
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        title={entry ? ghs(entry.amount) : 'Ledger'}
        description={entry?.full_name ?? entry?.rider_id.slice(0, 8)}
        footer={
          entry && entry.rider_id !== riderId ? (
            <Button
              variant="secondary"
              onClick={() => {
                setDraft(entry.rider_id)
                setRiderId(entry.rider_id)
                setPage(1)
                sheet.close()
              }}
            >
              Only this rider
            </Button>
          ) : null
        }
      >
        {entry ? (
          <DetailRows
            rows={[
              { label: 'Type', value: label(entry.type) },
              { label: 'Amount', value: ghs(entry.amount) },
              { label: 'Balance after', value: ghs(entry.balance_after) },
              { label: 'When', value: dateTime(entry.created_at) },
              { label: 'Note', value: entry.note ?? '-' },
              {
                label: 'Rider id',
                value: <span className="font-mono text-caption">{entry.rider_id}</span>,
              },
            ]}
          />
        ) : null}
      </RecordSheet>
    </>
  )
}
