import { useState } from 'react'
import { EmptyState, Field, LoadError, StatusBadge, StatusFilter } from '@/components/common'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import { BikeIcon } from '@/components/icons'
import { DetailRows, DetailSection, RecordSheet } from '@/components/record-sheet'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  get,
  type ListPage,
  post,
  type RiderDetail,
  type RiderDocument,
  type RiderRow,
} from '@/lib/api'
import { dateTime, ghs, ghsToPesewas, label, localPhone } from '@/lib/format'
import { useAction, useDialogTarget, useLoad } from '@/lib/hooks'
import { cn } from '@/lib/utils'

const STATUSES = ['pending', 'approved', 'rejected', 'suspended']

const columns: DataColumn<RiderRow>[] = [
  {
    id: 'name',
    header: 'Rider',
    sortValue: (row) => row.full_name ?? '',
    cell: (row) => row.full_name ?? 'Unnamed',
  },
  {
    id: 'phone',
    header: 'Phone',
    desktop: true,
    sortValue: (row) => row.phone_e164,
    cell: (row) => localPhone(row.phone_e164),
  },
  {
    id: 'online',
    header: 'Online',
    desktop: true,
    sortValue: (row) => (row.is_online ? 1 : 0),
    cell: (row) => <OnlineStatus online={row.is_online} />,
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (row) => row.status,
    cell: (row) => <StatusBadge status={row.status} />,
  },
]

function DocumentReview({
  document,
  busy,
  onReview,
}: {
  document: RiderDocument
  busy: boolean
  onReview: (document: RiderDocument, verified: boolean) => void
}) {
  const title = label(document.type)
  return (
    <li className="flex flex-col gap-3 border-b py-4 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <span>{title}</span>
        <StatusBadge status={document.verified ? 'approved' : 'pending'} />
      </div>
      {document.kind === 'pdf' ? (
        <a
          href={document.url}
          target="_blank"
          rel="noreferrer"
          className="text-brand underline-offset-4 hover:underline"
        >
          Open PDF
        </a>
      ) : (
        <a
          href={document.url}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-lg bg-muted"
        >
          <img src={document.url} alt={title} className="max-h-72 w-full object-contain" />
        </a>
      )}
      {document.expires_on ? (
        <p className="text-caption text-muted-foreground">Expires {document.expires_on}</p>
      ) : null}
      <Button
        size="sm"
        variant={document.verified ? 'secondary' : 'default'}
        className="self-start"
        disabled={busy}
        onClick={() => onReview(document, !document.verified)}
      >
        {document.verified ? 'Mark pending' : 'Verify'}
      </Button>
    </li>
  )
}

function OnlineStatus({ online }: { online: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cn('size-2 rounded-full', online ? 'bg-brand' : 'bg-border')} />
      {online ? 'Online' : 'Offline'}
    </span>
  )
}

type Verb = 'reject' | 'suspend'

export function RidersPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(
    () =>
      get<ListPage<RiderRow>>(
        `/admin/riders?${listQuery(page, q, { status: status || undefined })}`,
      ),
    `${status}:${page}:${q}`,
  )
  const [stamp, setStamp] = useState(0)
  const sheet = useDialogTarget<RiderRow>()
  const reasonDialog = useDialogTarget<{ rider: RiderRow; verb: Verb }>()
  const topupDialog = useDialogTarget<RiderRow>()
  const [reason, setReason] = useState('')
  const [amount, setAmount] = useState('')
  const [topupReason, setTopupReason] = useState('')
  const action = useAction(reload)

  function ask(verb: Verb) {
    const rider = sheet.target
    if (!rider) return
    setReason('')
    reasonDialog.show({ rider, verb })
  }

  async function confirm() {
    const target = reasonDialog.target
    if (!target) return
    const name = target.rider.full_name ?? 'Rider'
    const ok = await action.run(
      () =>
        post(`/admin/riders/${target.rider.user_id}/${target.verb}`, {
          reason: reason.trim() || undefined,
        }),
      `${name} ${target.verb === 'reject' ? 'rejected' : 'suspended'}`,
    )
    if (ok) {
      reasonDialog.close()
      sheet.close()
    }
  }

  async function confirmTopup() {
    const rider = topupDialog.target
    if (!rider) return
    const pesewas = ghsToPesewas(amount)
    const note = topupReason.trim()
    if (pesewas === null || pesewas > 1_000_000 || note.length < 3) return
    const ok = await action.run(
      () =>
        post(`/admin/riders/${rider.user_id}/wallet/cash-topup`, {
          amount: pesewas,
          reason: note,
        }),
      `${rider.full_name ?? 'Rider'} topped up`,
    )
    if (ok) {
      topupDialog.close()
      setStamp((value) => value + 1)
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
        rowKey={(row) => row.user_id}
        searchLabel="Search riders"
        haystack={(row) => `${row.full_name ?? ''} ${localPhone(row.phone_e164)} ${row.status}`}
        onRow={sheet.show}
        empty={
          <EmptyState icon={BikeIcon} title="No riders here">
            {status === 'pending'
              ? 'Nobody is waiting for approval.'
              : status
                ? 'No riders match this filter.'
                : 'Riders will show up here.'}
          </EmptyState>
        }
      />

      <RiderSheet
        rider={sheet.target}
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        stamp={stamp}
        busy={action.busy}
        onApprove={() => {
          const rider = sheet.target
          if (!rider) return
          void action
            .run(
              () => post(`/admin/riders/${rider.user_id}/approve`),
              `${rider.full_name ?? 'Rider'} approved`,
            )
            .then((ok) => {
              if (ok) setStamp((value) => value + 1)
            })
        }}
        onReject={() => ask('reject')}
        onSuspend={() => ask('suspend')}
        onTopUp={() => {
          const rider = sheet.target
          if (!rider) return
          setAmount('')
          setTopupReason('')
          topupDialog.show(rider)
        }}
        onReview={(document, verified) => {
          const rider = sheet.target
          if (!rider) return
          void action
            .run(
              () =>
                post(`/admin/riders/${rider.user_id}/documents/${document.id}`, { verified }),
              `${label(document.type)} ${verified ? 'verified' : 'marked pending'}`,
            )
            .then((ok) => {
              if (ok) setStamp((value) => value + 1)
            })
        }}
      />

      <Dialog open={reasonDialog.open} onOpenChange={reasonDialog.setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reasonDialog.target?.verb === 'reject' ? 'Reject' : 'Suspend'}{' '}
              {reasonDialog.target?.rider.full_name ?? 'rider'}
            </DialogTitle>
            <DialogDescription>
              {reasonDialog.target?.verb === 'reject'
                ? 'They will not be able to take deliveries. You can approve them later.'
                : 'They will be taken offline and cannot take deliveries until approved again.'}
            </DialogDescription>
          </DialogHeader>
          <Field id="reason" label="Reason (optional)" hint="Kept on the rider's record.">
            <Textarea
              id="reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={reasonDialog.close}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={action.busy} onClick={() => void confirm()}>
              {reasonDialog.target?.verb === 'reject' ? 'Reject' : 'Suspend'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={topupDialog.open} onOpenChange={topupDialog.setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Top up {topupDialog.target?.full_name ?? 'rider'}</DialogTitle>
            <DialogDescription>
              Records cash you collected. The amount is added to their wallet.
            </DialogDescription>
          </DialogHeader>
          <Field id="topup-amount" label="Amount (GHS)">
            <Input
              id="topup-amount"
              inputMode="decimal"
              value={amount}
              placeholder="0.00"
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>
          <Field id="topup-reason" label="Reason">
            <Textarea
              id="topup-reason"
              value={topupReason}
              maxLength={500}
              onChange={(event) => setTopupReason(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={topupDialog.close}>
              Cancel
            </Button>
            <Button
              disabled={
                action.busy ||
                ghsToPesewas(amount) === null ||
                (ghsToPesewas(amount) ?? 0) > 1_000_000 ||
                topupReason.trim().length < 3
              }
              onClick={() => void confirmTopup()}
            >
              Top up
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function RiderSheet({
  rider,
  open,
  onOpenChange,
  stamp,
  busy,
  onApprove,
  onReject,
  onSuspend,
  onTopUp,
  onReview,
}: {
  rider: RiderRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  stamp: number
  busy: boolean
  onApprove: () => void
  onReject: () => void
  onSuspend: () => void
  onTopUp: () => void
  onReview: (document: RiderDocument, verified: boolean) => void
}) {
  const detail = useLoad(
    () => (rider ? get<RiderDetail>(`/admin/riders/${rider.user_id}`) : Promise.resolve(null)),
    `${rider?.user_id ?? ''}:${stamp}`,
  )
  const record = detail.data?.user_id === rider?.user_id ? detail.data : null
  const status = record?.status ?? rider?.status

  return (
    <RecordSheet
      open={open}
      onOpenChange={onOpenChange}
      title={rider?.full_name ?? 'Rider'}
      description={rider ? localPhone(rider.phone_e164) : undefined}
      footer={
        status ? (
          <>
            {status === 'pending' || status === 'rejected' ? (
              <Button disabled={busy} onClick={onApprove}>
                Approve
              </Button>
            ) : null}
            {status === 'pending' ? (
              <Button variant="destructive-outline" onClick={onReject}>
                Reject
              </Button>
            ) : null}
            {status !== 'suspended' ? (
              <Button variant="destructive-outline" onClick={onSuspend}>
                Suspend
              </Button>
            ) : null}
          </>
        ) : null
      }
    >
      {detail.loading && !record ? (
        <div className="flex flex-col gap-3 py-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : record ? (
        <RiderBody record={record} busy={busy} onReview={onReview} onTopUp={onTopUp} />
      ) : detail.error ? (
        <p className="py-5 text-body text-destructive">{detail.error}</p>
      ) : null}
    </RecordSheet>
  )
}

function RiderBody({
  record,
  busy,
  onReview,
  onTopUp,
}: {
  record: RiderDetail
  busy: boolean
  onReview: (document: RiderDocument, verified: boolean) => void
  onTopUp: () => void
}) {
  return (
    <>
      <DetailSection title="Profile">
        <DetailRows
          rows={[
            { label: 'Status', value: <StatusBadge status={record.status} /> },
            { label: 'Online', value: <OnlineStatus online={record.is_online} /> },
            { label: 'Rating', value: Number(record.rating_avg).toFixed(1) },
            { label: 'Deliveries', value: record.completed_count },
            { label: 'Cancellations', value: record.cancel_count },
            { label: 'Last seen', value: dateTime(record.last_seen_at) },
            { label: 'Approved', value: dateTime(record.approved_at) },
            { label: 'Joined', value: dateTime(record.created_at) },
          ]}
        />
      </DetailSection>
      <DetailSection title="Vehicle">
        {record.vehicle ? (
          <DetailRows
            rows={[
              { label: 'Plate', value: record.vehicle.plate_no },
              { label: 'Make', value: record.vehicle.make_model ?? '-' },
              { label: 'Color', value: record.vehicle.color ?? '-' },
              { label: 'Box', value: record.vehicle.has_box ? 'Yes' : 'No' },
            ]}
          />
        ) : (
          <p className="py-2 text-body text-muted-foreground">No vehicle registered.</p>
        )}
      </DetailSection>
      <DetailSection title="Documents">
        {record.documents.length === 0 ? (
          <p className="py-2 text-body text-muted-foreground">No documents uploaded.</p>
        ) : (
          <ul className="flex flex-col">
            {record.documents.map((document) => (
              <DocumentReview
                key={document.id}
                document={document}
                busy={busy}
                onReview={onReview}
              />
            ))}
          </ul>
        )}
      </DetailSection>
      <DetailSection title="Wallet">
        <DetailRows
          rows={[
            { label: 'Balance', value: ghs(record.wallet_balance) },
            { label: 'Credit', value: ghs(record.wallet_credit_limit) },
            { label: 'Account', value: record.wallet_status ? label(record.wallet_status) : '-' },
          ]}
        />
        <Button size="sm" className="mt-3" disabled={busy} onClick={onTopUp}>
          Top up
        </Button>
      </DetailSection>
      <DetailSection title="Recent orders">
        {record.orders.length === 0 ? (
          <p className="py-2 text-body text-muted-foreground">No deliveries yet.</p>
        ) : (
          <ul>
            {record.orders.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="font-mono text-caption">{order.short_code}</span>
                  <span className="block truncate text-caption text-muted-foreground">
                    {order.pickup_text}
                  </span>
                </span>
                <StatusBadge status={order.status} />
              </li>
            ))}
          </ul>
        )}
      </DetailSection>
      <DetailSection title="Recent ledger">
        {record.ledger.length === 0 ? (
          <p className="py-2 text-body text-muted-foreground">No wallet movements.</p>
        ) : (
          <ul>
            {record.ledger.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-caption text-muted-foreground">{label(entry.type)}</span>
                <span
                  className={cn(
                    'tabular-nums',
                    Number(entry.amount) < 0 ? 'text-destructive' : 'text-brand',
                  )}
                >
                  {ghs(entry.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DetailSection>
    </>
  )
}
