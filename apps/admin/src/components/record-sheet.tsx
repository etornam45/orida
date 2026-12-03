import type { ReactNode } from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

/** Side panel for one record. Full width on a phone, a panel on a wide screen. */
export function RecordSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-hidden p-0 text-body data-[side=right]:w-full! data-[side=right]:sm:max-w-md!">
        <SheetHeader className="border-b px-6 py-5 pr-14">
          <SheetTitle className="text-title">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="text-body text-muted-foreground">
              {description}
            </SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-6">{children}</div>
        {footer ? (
          <SheetFooter className="border-t bg-card px-6 py-4 sm:flex-row sm:justify-end">
            {footer}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b py-5 last:border-b-0">
      <h3 className="mb-1 text-caption text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

export function DetailRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl>
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-6 py-2">
          <dt className="shrink-0 text-caption text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 text-right text-body wrap-break-word">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
