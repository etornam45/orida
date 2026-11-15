import { useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native'
import { useAuth } from '@/lib/auth'
import {
  Screen,
  useTheme,
  Text,
  StatusPill,
  EmptyState,
} from '@orida/ui'

interface OrderItem {
  id: string
  status: string
  createdAt: string
  pickup: { text: string }
  dropoff: { text: string }
  finalPrice?: number
  packageSize: string
}

export default function OrdersScreen() {
  const router = useRouter()
  const { client } = useAuth()
  const [orders, setOrders] = useState<OrderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const { colors, space, radius } = useTheme()

  const fetchOrders = useCallback(async () => {
    try {
      const res = await client.v1.me.orders.get({
        query: { limit: 20 },
      })
      if (res.data && Array.isArray(res.data)) {
        setOrders(res.data as unknown as OrderItem[])
      }
    } catch {
      // fallback
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [client])

  const onRefresh = () => {
    setRefreshing(true)
    void fetchOrders()
  }

  const renderItem = ({ item }: { item: OrderItem }) => {
    const isCompleted = item.status === 'delivered'
    const isCancelled = item.status === 'cancelled'
    const priceGhs = item.finalPrice ? (item.finalPrice / 100).toFixed(2) : '--'

    return (
      <Pressable
        style={[
          styles.orderCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: space[4],
            gap: space[2],
          },
        ]}
        onPress={() => router.push(`/order/${item.id}`)}
      >
        <View style={styles.cardHeader}>
          <Text variant="small" color={colors.textMuted}>
            {new Date(item.createdAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
          <StatusPill
            tone={isCompleted ? 'success' : isCancelled ? 'danger' : 'neutral'}
            label={item.status.toUpperCase()}
          />
        </View>

        <View style={styles.routeContainer}>
          <Text variant="body" color={colors.text} numberOfLines={1}>
            ● {item.pickup?.text || 'Pickup'}
          </Text>
          <Text variant="body" color={colors.text} numberOfLines={1}>
            ■ {item.dropoff?.text || 'Drop-off'}
          </Text>
        </View>

        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <Text variant="headline" color={colors.money}>
            GH₵ {priceGhs}
          </Text>
          <Text variant="button" color={colors.brand}>
            Details →
          </Text>
        </View>
      </Pressable>
    )
  }

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text variant="heading" color={colors.text}>Order History</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <EmptyState
            title="No orders yet"
            description="When you send a package across Kumasi, your deliveries will appear here."
            actionLabel="Send a package"
            onAction={() => router.push('/order/new')}
          />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: space[4], gap: space[3] }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.brand]} />
          }
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  orderCard: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  routeContainer: { gap: 4, marginVertical: 4 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})
