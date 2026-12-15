import type { OrderStatus } from '@orida/shared'
import type { IconName } from '@/ui/icon'

export type StatusTone = 'active' | 'done' | 'ended' | 'cancelled'

export interface StatusView {
  label: string
  tone: StatusTone
  icon: IconName
}

const VIEWS: Record<OrderStatus, StatusView> = {
  searching: { label: 'Finding a rider', tone: 'active', icon: 'clock' },
  confirmed: { label: 'Rider on the way', tone: 'active', icon: 'bike' },
  in_transit: { label: 'Out for delivery', tone: 'active', icon: 'route' },
  delivered: { label: 'Delivered', tone: 'done', icon: 'check' },
  completed: { label: 'Completed', tone: 'done', icon: 'check' },
  cancelled: { label: 'Cancelled', tone: 'cancelled', icon: 'x' },
  expired: { label: 'Expired', tone: 'ended', icon: 'clock' },
  disputed: { label: 'In review', tone: 'ended', icon: 'clock' },
}

export function orderStatus(status: OrderStatus): StatusView {
  return VIEWS[status]
}

export function isActiveOrder(status: OrderStatus): boolean {
  return VIEWS[status].tone === 'active'
}
