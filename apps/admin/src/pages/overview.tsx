import { type ReactNode, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts'
import { LoadError } from '@/components/common'
import {
  BanknoteIcon,
  BikeIcon,
  type IconComponent,
  PackageIcon,
  RefreshCwIcon,
  RouteIcon,
  ServerIcon,
  WalletIcon,
} from '@/components/icons'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { get, type SeriesRow, type Stats } from '@/lib/api'
import { ghs } from '@/lib/format'
import { useLoad } from '@/lib/hooks'
import { cn } from '@/lib/utils'

const RANGES = ['7', '30', '90'] as const
type Range = (typeof RANGES)[number]

const ordersConfig = {
  created: { label: 'Created', color: 'var(--chart-3)' },
  delivered: { label: 'Delivered', color: 'var(--chart-1)' },
} satisfies ChartConfig

const feesConfig = {
  fees: { label: 'Platform fees', color: 'var(--chart-1)' },
} satisfies ChartConfig

const ridersConfig = {
  riders_approved: { label: 'Approved', color: 'var(--chart-2)' },
} satisfies ChartConfig

const statusConfig = {
  active: { label: 'In progress', color: 'var(--chart-1)' },
  delivered: { label: 'Delivered', color: 'var(--chart-3)' },
  cancelled: { label: 'Cancelled', color: 'var(--chart-4)' },
  expired: { label: 'Expired', color: 'var(--chart-2)' },
  disputed: { label: 'Disputed', color: 'var(--chart-5)' },
} satisfies ChartConfig

function shortDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })
}

function longDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function sum(rows: SeriesRow[], key: keyof Omit<SeriesRow, 'day'>): number {
  return rows.reduce((total, row) => total + row[key], 0)
}

export function OverviewPage() {
  const [range, setRange] = useState<Range>('30')
  const stats = useLoad(() => get<Stats>('/admin/stats'))
  const series = useLoad(() => get<SeriesRow[]>(`/admin/stats/series?days=${range}`), range)

  const rows = series.data ?? []
  const loading = series.loading && !series.data

  const orders = stats.data?.orders

  return (
    <>
      {stats.error ? <LoadError message={stats.error} onRetry={() => void stats.reload()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Kpi
          icon={BanknoteIcon}
          name={`Platform fees, last ${range} days`}
          value={series.data ? ghs(sum(rows, 'fees')) : undefined}
          note={series.data ? `${ghs(sum(rows, 'gmv'))} delivered value` : undefined}
        />
        <Kpi
          to="/orders"
          icon={PackageIcon}
          name="Orders today"
          value={orders?.today}
          note="Created in the last 24 hours"
        />
        <Kpi
          to="/orders"
          icon={RouteIcon}
          name="In progress"
          value={orders ? orders.searching + orders.confirmed + orders.in_transit : undefined}
          note={
            orders
              ? `${orders.searching} searching · ${orders.confirmed} confirmed · ${orders.in_transit} in transit`
              : undefined
          }
        />
        <Kpi
          to="/riders"
          icon={BikeIcon}
          name="Riders online"
          value={stats.data?.riders.online}
          note={stats.data ? `${stats.data.riders.pending} waiting for approval` : undefined}
          tone={stats.data && stats.data.riders.pending > 0 ? 'brand' : undefined}
        />
        <Kpi
          to="/jobs"
          icon={ServerIcon}
          name="Dead jobs"
          value={stats.data?.jobs.dead}
          note={stats.data ? `${stats.data.jobs.due} due now` : undefined}
          tone={stats.data && stats.data.jobs.dead > 0 ? 'danger' : undefined}
        />
        <Kpi
          to="/ledger"
          icon={WalletIcon}
          name="Rider wallets"
          value={stats.data ? ghs(stats.data.money.wallet_balance) : undefined}
          note={
            stats.data
              ? `${stats.data.money.negative_wallets} below zero · ${ghs(stats.data.money.credit_limit)} credit`
              : undefined
          }
          tone={stats.data && stats.data.money.negative_wallets > 0 ? 'danger' : undefined}
        />
      </div>

      <div className="mt-8 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-title">Last {range} days</h2>
          <p className="text-caption text-muted-foreground">
            Created, delivered, and fees in this window
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            value={range}
            onValueChange={(value) => {
              if (value) setRange(value as Range)
            }}
            aria-label="Date range"
          >
            {RANGES.map((days) => (
              <ToggleGroupItem key={days} value={days}>
                {days} days
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void stats.reload()
              void series.reload()
            }}
          >
            <RefreshCwIcon className={cn(series.loading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {series.error ? (
        <LoadError message={series.error} onRetry={() => void series.reload()} />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Orders"
          description="New orders and ones marked delivered, per day"
          summary={
            series.data ? (
              <span className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                <LegendDot color="bg-chart-3" label={`${sum(rows, 'created')} created`} />
                <LegendDot color="bg-chart-1" label={`${sum(rows, 'delivered')} delivered`} />
              </span>
            ) : undefined
          }
          loading={loading}
        >
          <ChartContainer config={ordersConfig} className="aspect-auto h-72 w-full">
            <AreaChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="fill-created" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-created)" stopOpacity={0.12} />
                  <stop offset="100%" stopColor="var(--color-created)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="fill-delivered" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-delivered)" stopOpacity={0.24} />
                  <stop offset="100%" stopColor="var(--color-delivered)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={shortDay}
              />
              <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelFormatter={(_, payload) => longDay(String(payload[0]?.payload.day))}
                  />
                }
              />
              <Area
                dataKey="created"
                type="linear"
                stroke="var(--color-created)"
                strokeWidth={1}
                fill="url(#fill-created)"
              />
              <Area
                dataKey="delivered"
                type="linear"
                stroke="var(--color-delivered)"
                strokeWidth={1.5}
                fill="url(#fill-delivered)"
              />
            </AreaChart>
          </ChartContainer>
        </ChartCard>

        <StatusDonut stats={stats.data} loading={stats.loading && !stats.data} />

        <ChartCard
          className="lg:col-span-2"
          title="Platform fees"
          description="Taken from rider wallets when a trip is delivered"
          summary={series.data ? ghs(sum(rows, 'fees')) : undefined}
          loading={loading}
        >
          <ChartContainer config={feesConfig} className="aspect-auto h-64 w-full">
            <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={shortDay}
              />
              <YAxis
                width={48}
                tickLine={false}
                axisLine={false}
                tickFormatter={(pesewas: number) => `${Math.round(pesewas / 100)}`}
              />
              <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<MoneyTooltip />} />
              <Bar dataKey="fees" fill="var(--color-fees)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="Riders approved"
          description={`New riders let onto the road, last ${range} days`}
          summary={series.data ? `${sum(rows, 'riders_approved')} approved` : undefined}
          loading={loading}
        >
          <ChartContainer config={ridersConfig} className="aspect-auto h-64 w-full">
            <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={32}
                tickFormatter={shortDay}
              />
              <YAxis width={24} tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip
                cursor={{ fill: 'var(--muted)' }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => longDay(String(payload[0]?.payload.day))}
                  />
                }
              />
              <Bar
                dataKey="riders_approved"
                fill="var(--color-riders_approved)"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </ChartCard>
      </div>
    </>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
      <span className={cn('size-2.5 rounded-xs', color)} />
      {label}
    </span>
  )
}

function Kpi({
  icon: Icon,
  name,
  value,
  note,
  tone,
  to,
  className,
}: {
  icon: IconComponent
  name: string
  value: string | number | undefined
  note?: string
  tone?: 'brand' | 'danger'
  to?: string
  className?: string
}) {
  const card = (
    <Card
      size="sm"
      className={cn('h-full', to && 'transition-colors group-hover:border-foreground')}
    >
      <CardHeader>
        <CardDescription className="text-body">{name}</CardDescription>
        <CardAction>
          <span
            className={cn(
              'flex size-10 items-center justify-center rounded-md bg-brand-soft text-brand',
              tone === 'danger' && 'bg-destructive-soft text-destructive',
            )}
          >
            <Icon className="size-6" />
          </span>
        </CardAction>
        {value === undefined ? (
          <Skeleton className="mt-1 h-8 w-24" />
        ) : (
          <CardTitle
            className={cn('text-display tabular-nums', tone === 'danger' && 'text-destructive')}
          >
            {value}
          </CardTitle>
        )}
      </CardHeader>
      <CardContent>
        {note === undefined ? (
          <Skeleton className="h-4 w-40" />
        ) : (
          <p
            className={cn(
              'text-caption text-muted-foreground',
              tone === 'brand' && 'text-brand',
              tone === 'danger' && 'text-destructive',
            )}
          >
            {note}
          </p>
        )}
      </CardContent>
    </Card>
  )

  if (!to) return <div className={className}>{card}</div>
  return (
    <Link
      to={to}
      className={cn(
        'group block rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring',
        className,
      )}
    >
      {card}
    </Link>
  )
}

function ChartCard({
  title,
  description,
  summary,
  loading,
  className,
  children,
}: {
  title: string
  description: string
  summary?: ReactNode
  loading: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {summary ? (
          <CardAction className="text-body text-muted-foreground tabular-nums">
            {summary}
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>{loading ? <Skeleton className="h-64 w-full" /> : children}</CardContent>
    </Card>
  )
}

function MoneyTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: { payload: SeriesRow }[]
}) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="grid min-w-44 gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-caption shadow-sm">
      <p className="text-foreground">{longDay(row.day)}</p>
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-xs bg-chart-1" />
        <span className="text-muted-foreground">Platform fees</span>
        <span className="ml-auto text-foreground tabular-nums">{ghs(row.fees)}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-xs border border-chart-3" />
        <span className="text-muted-foreground">Delivered value</span>
        <span className="ml-auto text-foreground tabular-nums">{ghs(row.gmv)}</span>
      </div>
      <p className="text-muted-foreground">
        {row.delivered} {row.delivered === 1 ? 'delivery' : 'deliveries'}
      </p>
    </div>
  )
}

function StatusDonut({ stats, loading }: { stats: Stats | null; loading: boolean }) {
  const slices = useMemo(() => {
    if (!stats) return []
    const { orders } = stats
    return [
      { key: 'active', value: orders.searching + orders.confirmed + orders.in_transit },
      { key: 'delivered', value: orders.delivered + orders.completed },
      { key: 'cancelled', value: orders.cancelled },
      { key: 'expired', value: orders.expired },
      { key: 'disputed', value: orders.disputed },
    ]
      .filter((slice) => slice.value > 0)
      .map((slice) => ({ ...slice, fill: `var(--color-${slice.key})` }))
  }, [stats])
  const total = slices.reduce((count, slice) => count + slice.value, 0)

  return (
    <ChartCard
      title="Order status"
      description="Every order so far, by where it ended up"
      loading={loading}
    >
      {total === 0 ? (
        <div className="flex h-64 items-center justify-center text-body text-muted-foreground">
          No orders yet
        </div>
      ) : (
        <ChartContainer config={statusConfig} className="mx-auto aspect-auto h-48 w-full">
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey="key" hideLabel />} />
            <Pie
              data={slices}
              dataKey="value"
              nameKey="key"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              strokeWidth={0}
            >
              {slices.map((slice) => (
                <Cell key={slice.key} fill={slice.fill} />
              ))}
              <Label
                content={({ viewBox }) => {
                  if (!viewBox || !('cx' in viewBox)) return null
                  return (
                    <text
                      x={viewBox.cx}
                      y={viewBox.cy}
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-display">
                        {total.toLocaleString()}
                      </tspan>
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy ?? 0) + 24}
                        className="fill-muted-foreground text-caption"
                      >
                        orders
                      </tspan>
                    </text>
                  )
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>
      )}
      {stats ? <StatusList orders={stats.orders} /> : null}
    </ChartCard>
  )
}

function StatusList({ orders }: { orders: Stats['orders'] }) {
  const rows: { key: keyof typeof statusConfig; label: string; value: number }[] = [
    {
      key: 'active',
      label: 'In progress',
      value: orders.searching + orders.confirmed + orders.in_transit,
    },
    {
      key: 'delivered',
      label: 'Delivered',
      value: orders.delivered + orders.completed,
    },
    { key: 'cancelled', label: 'Cancelled', value: orders.cancelled },
    { key: 'expired', label: 'Expired', value: orders.expired },
    { key: 'disputed', label: 'Disputed', value: orders.disputed },
  ]

  return (
    <ul className="mt-4 flex flex-col gap-2">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-2 text-caption">
          <span
            className="size-2.5 shrink-0 rounded-xs"
            style={{ background: statusConfig[row.key].color }}
          />
          <span className="text-muted-foreground">{row.label}</span>
          <span className="ml-auto tabular-nums text-foreground">{row.value}</span>
        </li>
      ))}
    </ul>
  )
}
