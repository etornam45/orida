import { useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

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
    const isCompleted = item.status === 'delivered' || item.status === 'completed'
    return (
      <Pressable
        style={styles.orderCard}
        onPress={() => router.push(`/order/${item.id}`)}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.orderDate}>
            {new Date(item.createdAt).toLocaleDateString()}
          </Text>
          <View
            style={[
              styles.statusPill,
              isCompleted ? styles.statusSuccess : styles.statusNeutral,
            ]}
          >
            <Text
              style={
                isCompleted ? styles.statusSuccessText : styles.statusNeutralText
              }
            >
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.routeContainer}>
          <Text style={styles.pointText} numberOfLines={1}>
            ● {item.pickup?.text || 'Pickup'}
          </Text>
          <Text style={styles.pointText} numberOfLines={1}>
            ■ {item.dropoff?.text || 'Drop-off'}
          </Text>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.priceText}>
            {item.finalPrice ? `GH₵ ${(item.finalPrice / 100).toFixed(2)}` : 'Negotiating'}
          </Text>
          <Text style={styles.viewDetail}>Details →</Text>
        </View>
      </Pressable>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={type.heading}>Order History</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptyDesc}>When you send a package, your deliveries will appear here.</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
          }
        />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  emptyDesc: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  list: { padding: spacing.lg, gap: spacing.md },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderDate: { fontSize: 13, color: colors.textMuted },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  statusSuccess: { backgroundColor: colors.primarySoft },
  statusSuccessText: { color: colors.primary, fontWeight: '700', fontSize: 11 },
  statusNeutral: { backgroundColor: colors.surfaceMuted },
  statusNeutralText: { color: colors.textMuted, fontWeight: '700', fontSize: 11 },
  routeContainer: { gap: 4, marginVertical: 4 },
  pointText: { fontSize: 14, color: colors.text, fontWeight: '500' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  priceText: { fontSize: 15, fontWeight: '700', color: colors.text },
  viewDetail: { fontSize: 13, fontWeight: '600', color: colors.primary },
})
