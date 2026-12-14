import type { OrderStatus } from '@orida/shared'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { listOrders } from '@/lib/api'
import { formatDistance, timeAgo } from '@/lib/format'
import { isActiveOrder, orderStatus } from '@/lib/order-status'
import { queryKeys } from '@/lib/query'
import type { OrderSummary } from '@/lib/types'
import { Button, EmptyState, OrderCard, OrderListSkeleton, Screen, Stack, Text } from '@/ui'
import { View } from 'react-native'

export default function OrdersScreen() {
  const orders = useQuery({
    queryKey: queryKeys.orders('sent'),
    queryFn: () => listOrders({ scope: 'sent', limit: 30 }),
    refetchInterval: 15_000,
  })
  const all = orders.data ?? []
  const active = all.filter((order) => isActiveOrder(order.status))
  const past = all.filter((order) => !isActiveOrder(order.status))

  return (
    <Screen
      title="Orders"
      tab
      refresh={{ refreshing: orders.isRefetching, onRefresh: () => void orders.refetch() }}
    >
      {orders.isLoading ? (
        <OrderListSkeleton />
      ) : orders.isError ? (
        <EmptyState
          art="error"
          label="Couldn't load your orders"
          action={
            <Button label="Try again" variant="secondary" onPress={() => void orders.refetch()} />
          }
        />
      ) : all.length === 0 ? (
        <EmptyState
          art="empty"
          label="No orders yet. Your deliveries will show up here."
          action={<Button label="Send a package" onPress={() => router.navigate('/(send)')} />}
        />
      ) : (
        <Stack space={24}>
          {active.length > 0 ? <Section title="Active" orders={active} /> : null}
          {past.length > 0 ? <Section title="History" orders={past} /> : null}
        </Stack>
      )}

      <View style={{ height: 50 }} />
    </Screen>
  )
}

function Section({ title, orders }: { title: string; orders: OrderSummary[] }) {
  return (
    <Stack space={8}>
      <Text variant="caption" tone="muted" style={{ fontWeight: '500', letterSpacing: 0.6 }}>
        {title.toUpperCase()}
      </Text>
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          status={orderStatus(order.status)}
          placed={timeAgo(order.createdAt)}
          from={order.pickupText}
          to={order.dropoffText}
          price={order.price.agreed ?? order.price.proposed}
          detail={formatDistance(order.distanceM)}
          onPress={() => openOrder(order)}
        />
      ))}
    </Stack>
  )
}

function openOrder(order: OrderSummary) {
  const status: OrderStatus = order.status
  // Searching, expired and cancelled orders live on the offers screen.
  if (status === 'searching' || status === 'expired' || status === 'cancelled') {
    router.push({ pathname: '/order/[id]', params: { id: order.id } })
    return
  }
  if (status === 'delivered') {
    router.push({ pathname: '/order/[id]/rate', params: { id: order.id } })
    return
  }
  router.push({ pathname: '/order/[id]/track', params: { id: order.id } })
}
