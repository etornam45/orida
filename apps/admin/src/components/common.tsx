import type { ReactNode } from 'react'
import { type IconComponent, OctagonXIcon, RefreshCwIcon } from '@/components/icons'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { TableBody, TableCell, TableRow } from '@/components/ui/table'
import { label, statusTone } from '@/lib/format'
import { cn } from '@/lib/utils'

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={statusTone(status)}>{label(status)}</Badge>
}

/** Status dropdown. `''` means every status, since Radix Select can't hold an empty value. */
export function StatusFilter({
  value,
  onChange,
  options,
  allLabel = 'All statuses',
  ariaLabel = 'Status filter',
}: {
  value: string
  onChange: (next: string) => void
  options: string[]
  allLabel?: string
  ariaLabel?: string
}) {
  return (
    <Select value={value || 'all'} onValueChange={(next) => onChange(next === 'all' ? '' : next)}>
      <SelectTrigger size="sm" className="min-w-40" aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {label(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Bordered surface that holds a page's table. */
export function TableCard({ children }: { children: ReactNode }) {
  return <Card className="gap-0 py-0">{children}</Card>
}

/** Row above a page's content: what the page holds on the left, filters and actions on the right. */
export function Toolbar({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert variant="destructive" className="mb-6">
      <OctagonXIcon />
      <AlertTitle>Couldn’t load this page</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      {onRetry ? (
        <AlertAction>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            <RefreshCwIcon />
            Retry
          </Button>
        </AlertAction>
      ) : null}
    </Alert>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: IconComponent
  title: string
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-16 text-center', className)}>
      <Icon className="size-12 text-brand" />
      <div className="flex flex-col gap-1">
        <p className="text-title">{title}</p>
        {children ? <p className="text-body text-muted-foreground">{children}</p> : null}
      </div>
    </div>
  )
}

/** Table body shown while rows load or when there are none. */
export function TableState({
  loading,
  columns,
  empty,
}: {
  loading: boolean
  columns: number
  empty: ReactNode
}) {
  if (loading) {
    return (
      <TableBody>
        {['a', 'b', 'c', 'd', 'e'].map((row) => (
          <TableRow key={row} className="hover:bg-transparent">
            {Array.from({ length: columns }, (_, column) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: placeholder cells have no identity.
              <TableCell key={column}>
                <Skeleton className="h-4 w-full max-w-32" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    )
  }
  return (
    <TableBody>
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={columns} className="h-auto p-0">
          {empty}
        </TableCell>
      </TableRow>
    </TableBody>
  )
}

export function Field({
  id,
  label: text,
  hint,
  error,
  children,
  className,
}: {
  id: string
  label: string
  hint?: string
  error?: string | null
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>{text}</Label>
      {children}
      {error ? (
        <p className="text-caption text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-caption text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
