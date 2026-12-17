import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/auth'
import { EmptyState, Field, LoadError, StatusBadge, StatusFilter } from '@/components/common'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import { PlusIcon, TriangleAlertIcon, UsersIcon } from '@/components/icons'
import { DetailRows, DetailSection, RecordSheet } from '@/components/record-sheet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  errorMessage,
  get,
  type ListPage,
  patch,
  post,
  type UserDetail,
  type UserRow,
} from '@/lib/api'
import { dateTime, label, localPhone } from '@/lib/format'
import { useAction, useDialogTarget, useLoad } from '@/lib/hooks'

const ROLES = ['customer', 'admin']
const STATES = ['active', 'blocked']
const DEFAULT_OTP_MINUTES = '5'

const BLOCK_REASONS = [
  'Repeated fake or abusive orders',
  'Fraud or payment abuse',
  'Harassing riders or support',
  'Requested by the customer',
  'Account may be compromised',
]
const OTHER_REASON = 'other'

type Verb = 'edit' | 'role' | 'block'

interface IssuedOtp {
  userId: string
  code: string
  expiresAt: string
  user?: UserRow
}

function parseExpiryMinutes(value: string): number | null {
  const minutes = Number(value)
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 43200) return null
  return minutes
}

const columns: DataColumn<UserRow>[] = [
  {
    id: 'name',
    header: 'User',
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
    id: 'role',
    header: 'Role',
    sortValue: (row) => row.role,
    cell: (row) => (
      <span className="inline-flex items-center gap-2">
        {label(row.role)}
        {row.is_rider ? <Badge variant="active">Rider</Badge> : null}
      </span>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (row) => (row.is_blocked ? 1 : 0),
    cell: (row) => <StatusBadge status={row.is_blocked ? 'blocked' : 'active'} />,
  },
  {
    id: 'joined',
    header: 'Joined',
    desktop: true,
    sortValue: (row) => row.created_at,
    cell: (row) => dateTime(row.created_at),
  },
]

export function UsersPage() {
  const { session } = useAuth()
  const selfId = session?.user.id
  const [role, setRole] = useState('')
  const [state, setState] = useState('')
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(
    () =>
      get<ListPage<UserRow>>(
        `/admin/users?${listQuery(page, q, {
          role: role || undefined,
          blocked: state === 'blocked' ? 'yes' : state === 'active' ? 'no' : undefined,
        })}`,
      ),
    `${role}:${state}:${page}:${q}`,
  )
  const [stamp, setStamp] = useState(0)
  const sheet = useDialogTarget<UserRow>()
  const dialog = useDialogTarget<{ user: UserRow; verb: Verb }>()
  const otpDialog = useDialogTarget<UserRow>()
  const [createOpen, setCreateOpen] = useState(false)
  const [issued, setIssued] = useState<IssuedOtp | null>(null)
  const [codeOpen, setCodeOpen] = useState(false)
  const [smsBusy, setSmsBusy] = useState(false)
  const action = useAction(reload)

  const [name, setName] = useState('')
  const [roleChoice, setRoleChoice] = useState('customer')
  const [reasonChoice, setReasonChoice] = useState('')
  const [reasonNote, setReasonNote] = useState('')
  const [createPhone, setCreatePhone] = useState('')
  const [createName, setCreateName] = useState('')
  const [createRole, setCreateRole] = useState('customer')
  const [createExpiry, setCreateExpiry] = useState(DEFAULT_OTP_MINUTES)
  const [otpExpiry, setOtpExpiry] = useState(DEFAULT_OTP_MINUTES)

  const isOther = reasonChoice === OTHER_REASON
  const note = reasonNote.trim()
  const reason = isOther ? note : note ? `${reasonChoice}: ${note}` : reasonChoice
  const target = dialog.target
  const createMinutes = parseExpiryMinutes(createExpiry)
  const otpMinutes = parseExpiryMinutes(otpExpiry)
  const createReady =
    createPhone.trim().length >= 7 &&
    createMinutes != null &&
    (createName.trim() === '' || createName.trim().length >= 2)

  function ask(verb: Verb, user: UserRow) {
    setName(user.full_name ?? '')
    setRoleChoice(user.role === 'admin' ? 'admin' : 'customer')
    setReasonChoice('')
    setReasonNote('')
    dialog.show({ user, verb })
  }

  function openCreate() {
    setCreatePhone('')
    setCreateName('')
    setCreateRole('customer')
    setCreateExpiry(DEFAULT_OTP_MINUTES)
    setCreateOpen(true)
  }

  function showIssued(next: IssuedOtp) {
    setIssued(next)
    setCodeOpen(true)
  }

  async function openOtp(user: UserRow) {
    if (user.is_blocked) return
    try {
      const live = await get<{ id: string; code: string | null; expiresAt: string | null }>(
        `/admin/users/${user.id}/otp`,
      )
      if (live.code && live.expiresAt) {
        showIssued({
          userId: user.id,
          code: live.code,
          expiresAt: live.expiresAt,
          user,
        })
        return
      }
    } catch (caught) {
      toast.error(errorMessage(caught))
      return
    }
    setOtpExpiry(DEFAULT_OTP_MINUTES)
    otpDialog.show(user)
  }

  function openGenerateNew() {
    if (!issued) return
    const user =
      issued.user ??
      data?.items.find((row) => row.id === issued.userId) ??
      (sheet.target?.id === issued.userId ? sheet.target : null) ??
      (otpDialog.target?.id === issued.userId ? otpDialog.target : null) ?? {
        id: issued.userId,
        full_name: null,
        phone_e164: '',
        role: 'customer' as const,
        is_blocked: false,
        rating_avg: '0',
        signup_channel: 'admin',
        created_at: new Date().toISOString(),
        is_rider: false,
      }
    setCodeOpen(false)
    setOtpExpiry(DEFAULT_OTP_MINUTES)
    otpDialog.show(user)
  }

  const ready =
    target?.verb === 'edit'
      ? name.trim().length >= 2
      : target?.verb === 'role'
        ? roleChoice !== target.user.role
        : reasonChoice !== '' && reason.length >= 3

  async function confirm() {
    if (!target) return
    const { user, verb } = target
    const who = user.full_name ?? localPhone(user.phone_e164)
    const ok = await action.run(
      () =>
        verb === 'edit'
          ? patch(`/admin/users/${user.id}`, { fullName: name.trim() })
          : verb === 'role'
            ? patch(`/admin/users/${user.id}`, { role: roleChoice })
            : post(`/admin/users/${user.id}/block`, { reason }),
      verb === 'edit'
        ? `${who} renamed`
        : verb === 'role'
          ? `${who} is now ${label(roleChoice).toLowerCase()}`
          : `${who} blocked`,
    )
    if (ok) {
      dialog.close()
      setStamp((value) => value + 1)
    }
  }

  function unblock(user: UserRow) {
    void action
      .run(
        () => post(`/admin/users/${user.id}/unblock`),
        `${user.full_name ?? localPhone(user.phone_e164)} unblocked`,
      )
      .then((ok) => {
        if (ok) setStamp((value) => value + 1)
      })
  }

  async function createUser() {
    if (createMinutes == null) return
    const ok = await action.run(async () => {
      const result = await post<{ id: string; code: string; expiresAt: string }>('/admin/users', {
        phone: createPhone.trim(),
        fullName: createName.trim() || undefined,
        role: createRole,
        expiresInMinutes: createMinutes,
      })
      showIssued({
        userId: result.id,
        code: result.code,
        expiresAt: result.expiresAt,
        user: {
          id: result.id,
          full_name: createName.trim() || null,
          phone_e164: createPhone.trim(),
          role: createRole as UserRow['role'],
          is_blocked: false,
          rating_avg: '0',
          signup_channel: 'admin',
          created_at: new Date().toISOString(),
          is_rider: false,
        },
      })
    }, 'User created')
    if (ok) {
      setCreateOpen(false)
      setStamp((value) => value + 1)
    }
  }

  async function generateOtp() {
    const user = otpDialog.target
    if (!user || otpMinutes == null) return
    const ok = await action.run(async () => {
      const result = await post<{ id: string; code: string; expiresAt: string }>(
        `/admin/users/${user.id}/otp`,
        { expiresInMinutes: otpMinutes },
      )
      showIssued({
        userId: result.id,
        code: result.code,
        expiresAt: result.expiresAt,
        user,
      })
    }, 'Login code generated')
    if (ok) otpDialog.close()
  }

  async function sendSms() {
    if (!issued) return
    setSmsBusy(true)
    try {
      await post(`/admin/users/${issued.userId}/otp/sms`, { code: issued.code })
      toast.success('Code sent by SMS')
    } catch (caught) {
      toast.error(errorMessage(caught))
    } finally {
      setSmsBusy(false)
    }
  }

  async function copyCode() {
    if (!issued) return
    try {
      await navigator.clipboard.writeText(issued.code)
      toast.success('Code copied')
    } catch {
      toast.error('Could not copy the code')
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
          <>
            <StatusFilter
              value={role}
              onChange={(next) => {
                setRole(next)
                setPage(1)
              }}
              options={ROLES}
              allLabel="All roles"
              ariaLabel="Role filter"
            />
            <StatusFilter
              value={state}
              onChange={(next) => {
                setState(next)
                setPage(1)
              }}
              options={STATES}
              allLabel="Any status"
            />
          </>
        }
        actions={
          <Button size="sm" onClick={openCreate}>
            <PlusIcon />
            New user
          </Button>
        }
        rowKey={(row) => row.id}
        searchLabel="Search users"
        haystack={(row) => `${row.full_name ?? ''} ${localPhone(row.phone_e164)} ${row.role}`}
        onRow={sheet.show}
        empty={
          <EmptyState icon={UsersIcon} title="No users here">
            {role || state ? 'No users match these filters.' : 'Users will show up here.'}
          </EmptyState>
        }
      />

      <UserSheet
        user={sheet.target}
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        stamp={stamp}
        busy={action.busy}
        isSelf={sheet.target?.id === selfId}
        onEdit={(user) => ask('edit', user)}
        onRole={(user) => ask('role', user)}
        onOtp={openOtp}
        onBlock={(user) => ask('block', user)}
        onUnblock={unblock}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New user</DialogTitle>
            <DialogDescription>
              Creates the account and a login code you can share or text.
            </DialogDescription>
          </DialogHeader>
          <Field id="create-phone" label="Phone">
            <Input
              id="create-phone"
              value={createPhone}
              inputMode="tel"
              autoComplete="tel"
              placeholder="0241234567"
              onChange={(event) => setCreatePhone(event.target.value)}
            />
          </Field>
          <Field id="create-name" label="Full name" hint="Optional.">
            <Input
              id="create-name"
              value={createName}
              maxLength={120}
              onChange={(event) => setCreateName(event.target.value)}
            />
          </Field>
          <Field id="create-role" label="Role">
            <Select value={createRole} onValueChange={setCreateRole}>
              <SelectTrigger id="create-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {label(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            id="create-expiry"
            label="Code expires in (minutes)"
            hint="1 to 43200 (30 days)."
          >
            <Input
              id="create-expiry"
              type="number"
              min={1}
              max={43200}
              value={createExpiry}
              onChange={(event) => setCreateExpiry(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button disabled={action.busy || !createReady} onClick={() => void createUser()}>
              Create and generate code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={otpDialog.open} onOpenChange={otpDialog.setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Generate login code for {otpDialog.target?.full_name ?? 'this user'}
            </DialogTitle>
            <DialogDescription>
              Generates a new login code. You can copy it or text it afterwards.
            </DialogDescription>
          </DialogHeader>
          <Field id="otp-expiry" label="Expires in (minutes)" hint="1 to 43200 (30 days).">
            <Input
              id="otp-expiry"
              type="number"
              min={1}
              max={43200}
              value={otpExpiry}
              onChange={(event) => setOtpExpiry(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={otpDialog.close}>
              Cancel
            </Button>
            <Button disabled={action.busy || otpMinutes == null} onClick={() => void generateOtp()}>
              Generate code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={codeOpen} onOpenChange={setCodeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Login code</DialogTitle>
            <DialogDescription>
              Share this code now. It expires {dateTime(issued?.expiresAt)}.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-md border bg-muted px-4 py-6 text-center font-mono text-3xl tracking-[0.3em]">
            {issued?.code}
          </p>
          <DialogFooter>
            <Button variant="secondary" onClick={openGenerateNew}>
              Generate new
            </Button>
            <Button variant="secondary" onClick={() => void copyCode()}>
              Copy
            </Button>
            <Button disabled={smsBusy || !issued} onClick={() => void sendSms()}>
              Send as SMS
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog.open} onOpenChange={dialog.setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {target?.verb === 'edit'
                ? 'Edit name'
                : `${target?.verb === 'role' ? 'Change role for' : 'Block'} ${target?.user.full_name ?? 'this user'}`}
            </DialogTitle>
            <DialogDescription>
              {target?.verb === 'edit'
                ? 'Shown to riders and on orders. The phone number cannot be changed.'
                : target?.verb === 'role'
                  ? 'Decides what this person can do in the app and in this panel.'
                  : 'Stops them signing in or placing orders. You can unblock them later.'}
            </DialogDescription>
          </DialogHeader>

          {target?.verb === 'edit' ? (
            <Field id="user-name" label="Full name">
              <Input
                id="user-name"
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          ) : null}

          {target?.verb === 'role' ? (
            <>
              <Field id="user-role" label="Role">
                <Select value={roleChoice} onValueChange={setRoleChoice}>
                  <SelectTrigger id="user-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {label(item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Alert variant="destructive">
                <TriangleAlertIcon />
                <AlertDescription>
                  {roleChoice === 'admin'
                    ? 'Admins can see and change everything in this panel, including other users. '
                    : 'They will lose access to this panel. '}
                  They are signed out of the app and sign in again to pick up the new role.
                </AlertDescription>
              </Alert>
            </>
          ) : null}

          {target?.verb === 'block' ? (
            <>
              <Alert variant="destructive">
                <TriangleAlertIcon />
                <AlertDescription>
                  They are signed out, cannot sign in again and cannot place orders until you
                  unblock them. Orders already in progress are not cancelled.
                </AlertDescription>
              </Alert>
              <Field id="block-reason-choice" label="Reason" hint="Kept on the user's record.">
                <Select value={reasonChoice} onValueChange={setReasonChoice}>
                  <SelectTrigger id="block-reason-choice" className="w-full">
                    <SelectValue placeholder="Choose a reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {BLOCK_REASONS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER_REASON}>Other</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {reasonChoice ? (
                <Field
                  id="block-reason"
                  label={isOther ? 'Describe the reason' : 'Note (optional)'}
                >
                  <Textarea
                    id="block-reason"
                    value={reasonNote}
                    maxLength={400}
                    onChange={(event) => setReasonNote(event.target.value)}
                  />
                </Field>
              ) : null}
            </>
          ) : null}

          <DialogFooter>
            <Button variant="secondary" onClick={dialog.close}>
              Cancel
            </Button>
            <Button
              variant={target?.verb === 'block' ? 'destructive' : 'default'}
              disabled={action.busy || !ready}
              onClick={() => void confirm()}
            >
              {target?.verb === 'edit' ? 'Save' : target?.verb === 'role' ? 'Change role' : 'Block'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function UserSheet({
  user,
  open,
  onOpenChange,
  stamp,
  busy,
  isSelf,
  onEdit,
  onRole,
  onOtp,
  onBlock,
  onUnblock,
}: {
  user: UserRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  stamp: number
  busy: boolean
  isSelf: boolean
  onEdit: (user: UserRow) => void
  onRole: (user: UserRow) => void
  onOtp: (user: UserRow) => void | Promise<void>
  onBlock: (user: UserRow) => void
  onUnblock: (user: UserRow) => void
}) {
  const detail = useLoad(
    () => (user ? get<UserDetail>(`/admin/users/${user.id}`) : Promise.resolve(null)),
    `${user?.id ?? ''}:${stamp}`,
  )
  const record = detail.data?.id === user?.id ? detail.data : null
  const current = record ?? user

  return (
    <RecordSheet
      open={open}
      onOpenChange={onOpenChange}
      title={current?.full_name ?? 'User'}
      description={current ? localPhone(current.phone_e164) : undefined}
      footer={
        current ? (
          <>
            <Button
              variant="secondary"
              disabled={current.is_blocked}
              onClick={() => void onOtp(current)}
            >
              Login code
            </Button>
            {isSelf ? (
              <p className="text-caption text-muted-foreground">
                This is your account, so it cannot be blocked or have its role changed.
              </p>
            ) : (
              <>
                <Button variant="secondary" onClick={() => onEdit(current)}>
                  Edit name
                </Button>
                <Button variant="secondary" onClick={() => onRole(current)}>
                  Change role
                </Button>
                {current.is_blocked ? (
                  <Button disabled={busy} onClick={() => onUnblock(current)}>
                    Unblock
                  </Button>
                ) : (
                  <Button variant="destructive-outline" onClick={() => onBlock(current)}>
                    Block
                  </Button>
                )}
              </>
            )}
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
        <UserBody record={record} />
      ) : detail.error ? (
        <p className="py-5 text-body text-destructive">{detail.error}</p>
      ) : null}
    </RecordSheet>
  )
}

function UserBody({ record }: { record: UserDetail }) {
  return (
    <>
      <DetailSection title="Profile">
        <DetailRows
          rows={[
            {
              label: 'Status',
              value: <StatusBadge status={record.is_blocked ? 'blocked' : 'active'} />,
            },
            { label: 'Role', value: label(record.role) },
            ...(record.rider_status
              ? [{ label: 'Rider', value: <StatusBadge status={record.rider_status} /> }]
              : []),
            { label: 'Rating', value: Number(record.rating_avg).toFixed(1) },
            { label: 'Strikes', value: record.strike_count },
            { label: 'Signed up via', value: label(record.signup_channel) },
            { label: 'Joined', value: dateTime(record.created_at) },
          ]}
        />
      </DetailSection>
      {record.is_blocked ? (
        <DetailSection title="Blocked">
          <p className="py-2 text-body">{record.blocked_reason ?? 'No reason recorded.'}</p>
        </DetailSection>
      ) : null}
      <DetailSection title="Orders sent">
        <DetailRows
          rows={[
            { label: 'Total', value: record.counts.sent },
            { label: 'Delivered', value: record.counts.delivered },
            { label: 'Cancelled', value: record.counts.cancelled },
          ]}
        />
      </DetailSection>
      <DetailSection title="Recent orders">
        {record.orders.length === 0 ? (
          <p className="py-2 text-body text-muted-foreground">No orders yet.</p>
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
    </>
  )
}
