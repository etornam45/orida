import { useState } from 'react'
import { EmptyState, Field, LoadError, StatusBadge, StatusFilter } from '@/components/common'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import { ScaleIcon } from '@/components/icons'
import { DetailRows, RecordSheet } from '@/components/record-sheet'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { type DisputeRow, get, type ListPage, post } from '@/lib/api'
import { dateTime } from '@/lib/format'
import { useAction, useDialogTarget, useLoad } from '@/lib/hooks'

const STATUSES = ['open', 'resolved', 'rejected']

const columns: DataColumn<DisputeRow>[] = [
  {
    id: 'order',
    header: 'Order',
    sortValue: (row) => row.short_code,
    cell: (row) => <span className="font-mono text-caption">{row.short_code}</span>,
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (row) => row.status,
    cell: (row) => <StatusBadge status={row.status} />,
  },
  {
    id: 'opened',
    header: 'Opened',
    desktop: true,
    sortValue: (row) => row.created_at,
    cell: (row) => <span className="text-muted-foreground">{dateTime(row.created_at)}</span>,
  },
]

type Outcome = 'resolved' | 'rejected'

export function DisputesPage() {
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(
    () =>
      get<ListPage<DisputeRow>>(
        `/admin/disputes?${listQuery(page, q, { status: status || undefined })}`,
      ),
    `${status}:${page}:${q}`,
  )
  const action = useAction(reload)
  const sheet = useDialogTarget<DisputeRow>()
  const confirmDialog = useDialogTarget<Outcome>()
  const [resolution, setResolution] = useState('')
  const dispute = sheet.target

  function ask(outcome: Outcome) {
    setResolution('')
    confirmDialog.show(outcome)
  }

  async function confirm() {
    if (!dispute || !confirmDialog.target) return
    const ok = await action.run(
      () =>
        post(`/admin/disputes/${dispute.id}/resolve`, {
          status: confirmDialog.target,
          resolution: resolution.trim() || undefined,
        }),
      `Dispute on ${dispute.short_code} ${confirmDialog.target}`,
    )
    if (ok) {
      confirmDialog.close()
      sheet.close()
    }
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
          <StatusFilter
            value={status}
            onChange={(next) => {
              setStatus(next)
              setPage(1)
            }}
            options={STATUSES}
          />
        }
        rowKey={(row) => row.id}
        searchLabel="Search disputes"
        haystack={(row) => `${row.short_code} ${row.reason} ${row.status}`}
        onRow={sheet.show}
        empty={
          <EmptyState icon={ScaleIcon} title="No disputes">
            {status === 'open'
              ? 'Nothing needs a decision right now.'
              : 'No disputes match this filter.'}
          </EmptyState>
        }
      />

      <RecordSheet
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        title={dispute ? `Order ${dispute.short_code}` : 'Dispute'}
        description={dispute ? dateTime(dispute.created_at) : undefined}
        footer={
          dispute?.status === 'open' ? (
            <>
              <Button onClick={() => ask('resolved')}>Resolve</Button>
              <Button variant="secondary" onClick={() => ask('rejected')}>
                Reject
              </Button>
            </>
          ) : null
        }
      >
        {dispute ? (
          <DetailRows
            rows={[
              { label: 'Status', value: <StatusBadge status={dispute.status} /> },
              { label: 'Opened', value: dateTime(dispute.created_at) },
              { label: 'Resolved', value: dateTime(dispute.resolved_at) },
              { label: 'Reason', value: dispute.reason },
              { label: 'Resolution', value: dispute.resolution ?? '-' },
            ]}
          />
        ) : null}
      </RecordSheet>

      <Dialog open={confirmDialog.open} onOpenChange={confirmDialog.setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmDialog.target === 'resolved' ? 'Resolve' : 'Reject'} dispute on{' '}
              {dispute?.short_code}
            </DialogTitle>
            <DialogDescription>{dispute?.reason}</DialogDescription>
          </DialogHeader>
          <Field id="resolution" label="Note for the record (optional)">
            <Textarea
              id="resolution"
              maxLength={1000}
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={confirmDialog.close}>
              Cancel
            </Button>
            <Button disabled={action.busy} onClick={() => void confirm()}>
              {confirmDialog.target === 'resolved' ? 'Mark resolved' : 'Reject dispute'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
