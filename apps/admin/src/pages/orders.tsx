import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'
import { EmptyState, Field, LoadError, StatusBadge, StatusFilter } from '@/components/common'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import {
  MapPinIcon,
  OctagonXIcon,
  PackageIcon,
  PlusIcon,
  TriangleAlertIcon,
} from '@/components/icons'
import { DetailRows, RecordSheet } from '@/components/record-sheet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage, get, type ListPage, type OrderRow, post } from '@/lib/api'
import { dateTime, distance, ghs, ghsToPesewas, label, localPhone } from '@/lib/format'
import { useAction, useDialogTarget, useLoad } from '@/lib/hooks'

const STATUSES = [
  'searching',
  'confirmed',
  'in_transit',
  'delivered',
  'completed',
  'cancelled',
  'expired',
  'disputed',
]

// Statuses support can still cancel. Delivered, expired and disputed orders are settled.
const CANCELLABLE = ['searching', 'confirmed', 'in_transit']

const CANCEL_REASONS = [
  'Customer asked to cancel',
  'Customer unreachable',
  'Rider unavailable or unresponsive',
  'Wrong address or order details',
  'Package cannot be delivered',
  'Duplicate order',
]
const OTHER_REASON = 'other'

const columns: DataColumn<OrderRow>[] = [
  {
    id: 'code',
    header: 'Code',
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
    id: 'route',
    header: 'Route',
    sortValue: (row) => row.pickup_text,
    cell: (row) => <span className="block max-w-48 truncate">{row.pickup_text}</span>,
  },
  {
    id: 'customer',
    header: 'Customer',
    desktop: true,
    sortValue: (row) => row.customer_name ?? row.customer_phone ?? '',
    cell: (row) => row.customer_name ?? (row.customer_phone ? localPhone(row.customer_phone) : '—'),
  },
]

interface Point {
  text: string
  lat: string
  lng: string
}

// Central Kumasi, so a phone order starts near the operating area.
const emptyPoint = (): Point => ({ text: '', lat: '6.6885', lng: '-1.6244' })

function PointFields({
  id,
  title,
  value,
  onChange,
}: {
  id: string
  title: string
  value: Point
  onChange: (next: Point) => void
}) {
  return (
    <fieldset className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2">
      <legend className="flex items-center gap-2 px-1 text-caption text-muted-foreground">
        <MapPinIcon className="size-4" />
        {title}
      </legend>
      <Field id={`${id}-text`} label="Address" className="sm:col-span-2">
        <Input
          id={`${id}-text`}
          required
          maxLength={200}
          value={value.text}
          onChange={(event) => onChange({ ...value, text: event.target.value })}
        />
      </Field>
      <Field id={`${id}-lat`} label="Latitude">
        <Input
          id={`${id}-lat`}
          required
          inputMode="decimal"
          value={value.lat}
          onChange={(event) => onChange({ ...value, lat: event.target.value })}
        />
      </Field>
      <Field id={`${id}-lng`} label="Longitude">
        <Input
          id={`${id}-lng`}
          required
          inputMode="decimal"
          value={value.lng}
          onChange={(event) => onChange({ ...value, lng: event.target.value })}
        />
      </Field>
    </fieldset>
  )
}

function CreateOrder({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [phone, setPhone] = useState('')
  const [pickup, setPickup] = useState<Point>(emptyPoint())
  const [dropoff, setDropoff] = useState<Point>(emptyPoint())
  const [packageSize, setPackageSize] = useState('small')
  const [receiverName, setReceiverName] = useState('')
  const [receiverPhone, setReceiverPhone] = useState('')
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [autoAccept, setAutoAccept] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    const proposedPrice = price.trim() ? ghsToPesewas(price) : undefined
    if (price.trim() && proposedPrice === null) {
      setError('Enter the price in GHS, for example 25 or 25.50')
      return
    }
    const coords = [pickup.lat, pickup.lng, dropoff.lat, dropoff.lng].map(Number)
    if (coords.some((value) => !Number.isFinite(value))) {
      setError('Latitude and longitude must be numbers')
      return
    }

    setBusy(true)
    try {
      await post('/admin/orders', {
        phone: phone.trim(),
        pickup: { lat: coords[0], lng: coords[1], text: pickup.text.trim() },
        dropoff: { lat: coords[2], lng: coords[3], text: dropoff.text.trim() },
        packageSize,
        receiverName: receiverName.trim(),
        receiverPhone: receiverPhone.trim(),
        proposedPrice: proposedPrice ?? undefined,
        packageNote: note.trim() || undefined,
        autoAccept,
      })
      toast.success('Order created. The customer will get an SMS.')
      onCreated()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
      <form onSubmit={submit} className="grid gap-6">
        <DialogHeader>
          <DialogTitle>New phone order</DialogTitle>
          <DialogDescription>
            Book a delivery for a customer who called in. Riders nearby see it straight away.
          </DialogDescription>
        </DialogHeader>
        <Field id="customer-phone" label="Customer phone">
          <Input
            id="customer-phone"
            type="tel"
            required
            placeholder="024 123 4567"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </Field>
        <PointFields id="pickup" title="Pickup" value={pickup} onChange={setPickup} />
        <PointFields id="dropoff" title="Dropoff" value={dropoff} onChange={setDropoff} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="receiver-name" label="Receiver name">
            <Input
              id="receiver-name"
              required
              minLength={2}
              maxLength={120}
              value={receiverName}
              onChange={(event) => setReceiverName(event.target.value)}
            />
          </Field>
          <Field id="receiver-phone" label="Receiver phone">
            <Input
              id="receiver-phone"
              type="tel"
              required
              value={receiverPhone}
              onChange={(event) => setReceiverPhone(event.target.value)}
            />
          </Field>
          <Field id="package-size" label="Package size">
            <Select value={packageSize} onValueChange={setPackageSize}>
              <SelectTrigger id="package-size" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="small">Small</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="large">Large</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field
            id="price"
            label="Offered price (GHS)"
            hint="Optional. Leave empty to use the fare."
          >
            <Input
              id="price"
              inputMode="decimal"
              placeholder="25.00"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>
          <Field id="note" label="Package note (optional)" className="sm:col-span-2">
            <Input
              id="note"
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <Checkbox
            id="auto-accept"
            checked={autoAccept}
            onCheckedChange={(checked) => setAutoAccept(checked === true)}
          />
          <Label htmlFor="auto-accept">Auto-accept the first rider offer</Label>
        </div>
        {error ? (
          <Alert variant="destructive">
            <OctagonXIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Create order
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}

export function OrdersPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const { data, error, loading, reload } = useLoad(
    () =>
      get<ListPage<OrderRow>>(
        `/admin/orders?${listQuery(page, q, { status: status || undefined })}`,
      ),
    `${status}:${page}:${q}`,
  )
  const sheet = useDialogTarget<OrderRow>()
  const order = sheet.target
  const cancelDialog = useDialogTarget<OrderRow>()
  const [reasonChoice, setReasonChoice] = useState('')
  const [reasonNote, setReasonNote] = useState('')
  const action = useAction(reload)

  const isOther = reasonChoice === OTHER_REASON
  const note = reasonNote.trim()
  const reason = isOther ? note : note ? `${reasonChoice}: ${note}` : reasonChoice
  const reasonReady = reasonChoice !== '' && reason.length >= 3

  async function cancelOrder() {
    const target = cancelDialog.target
    if (!target) return
    const ok = await action.run(
      () => post(`/admin/orders/${target.id}/cancel`, { reason }),
      `Order ${target.short_code} cancelled`,
    )
    if (ok) {
      cancelDialog.close()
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
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <PlusIcon />
            New phone order
          </Button>
        }
        rowKey={(row) => row.id}
        searchLabel="Search orders"
        haystack={(row) =>
          `${row.short_code} ${row.pickup_text} ${row.dropoff_text} ${row.customer_name ?? ''} ${row.rider_name ?? ''}`
        }
        onRow={sheet.show}
        empty={
          <EmptyState icon={PackageIcon} title="No orders">
            {status ? 'No orders match this filter.' : 'Orders will show up here.'}
          </EmptyState>
        }
      />

      <RecordSheet
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        title={order?.short_code ?? 'Order'}
        description={order ? label(order.status) : undefined}
        footer={
          order && CANCELLABLE.includes(order.status) ? (
            <Button
              variant="destructive-outline"
              onClick={() => {
                setReasonChoice('')
                setReasonNote('')
                cancelDialog.show(order)
              }}
            >
              Cancel order
            </Button>
          ) : undefined
        }
      >
        {order ? (
          <DetailRows
            rows={[
              { label: 'Status', value: <StatusBadge status={order.status} /> },
              { label: 'Pickup', value: order.pickup_text },
              { label: 'Dropoff', value: order.dropoff_text },
              { label: 'Distance', value: distance(order.distance_m) },
              { label: 'Offered', value: ghs(order.proposed_price) },
              { label: 'Agreed', value: ghs(order.agreed_price) },
              { label: 'Fee', value: ghs(order.platform_fee) },
              { label: 'Channel', value: label(order.channel) },
              {
                label: 'Customer',
                value:
                  order.customer_name ??
                  (order.customer_phone ? localPhone(order.customer_phone) : '-'),
              },
              { label: 'Rider', value: order.rider_name ?? '-' },
              { label: 'Created', value: dateTime(order.created_at) },
              { label: 'Confirmed', value: dateTime(order.confirmed_at) },
              { label: 'Delivered', value: dateTime(order.delivered_at) },
            ]}
          />
        ) : null}
      </RecordSheet>

      <Dialog open={cancelDialog.open} onOpenChange={cancelDialog.setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel order {cancelDialog.target?.short_code}?</DialogTitle>
            <DialogDescription>
              This closes the order for good. It cannot be reopened.
            </DialogDescription>
          </DialogHeader>
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertDescription>
              {cancelDialog.target?.rider_name
                ? `${cancelDialog.target.rider_name} is on this order. They will see it as cancelled and get the platform fee back.`
                : 'Riders will stop seeing it and any pending offers are closed.'}{' '}
              The customer will see it as cancelled.
            </AlertDescription>
          </Alert>
          <Field id="cancel-reason-choice" label="Reason" hint="Kept on the order record.">
            <Select value={reasonChoice} onValueChange={setReasonChoice}>
              <SelectTrigger id="cancel-reason-choice" className="w-full">
                <SelectValue placeholder="Choose a reason" />
              </SelectTrigger>
              <SelectContent>
                {CANCEL_REASONS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
                <SelectItem value={OTHER_REASON}>Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {reasonChoice ? (
            <Field id="cancel-reason" label={isOther ? 'Describe the reason' : 'Note (optional)'}>
              <Textarea
                id="cancel-reason"
                value={reasonNote}
                maxLength={400}
                onChange={(event) => setReasonNote(event.target.value)}
              />
            </Field>
          ) : null}
          <DialogFooter>
            <Button variant="secondary" onClick={cancelDialog.close}>
              Keep order
            </Button>
            <Button
              variant="destructive"
              disabled={action.busy || !reasonReady}
              onClick={() => void cancelOrder()}
            >
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={creating} onOpenChange={setCreating}>
        {creating ? (
          <CreateOrder
            onClose={() => setCreating(false)}
            onCreated={() => {
              setCreating(false)
              void reload()
            }}
          />
        ) : null}
      </Dialog>
    </>
  )
}
