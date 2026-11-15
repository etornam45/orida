import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { useAuth } from '@/lib/auth'
import {
  useTheme,
  Text,
  Screen,
  StatusPill,
  RouteSummary,
  SolarIcon,
  Button,
} from '@orida/ui'

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchOrder = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).get()
      if (res.data) setOrder(res.data)
    } finally {
      setLoading(false)
    }
  }, [client, id])

  useEffect(() => {
    void fetchOrder()
  }, [fetchOrder])

  if (loading || !order) {
    return (
      <Screen edges={['top', 'bottom']} backgroundColor={colors.bg}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      </Screen>
    )
  }

  const priceGhs = ((order.finalPrice || order.proposedPrice || 0) / 100).toFixed(2)

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="arrowLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>
          Order #{order.id.slice(-6).toUpperCase()}
        </Text>
      </View>

      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
          <View style={styles.statusRow}>
            <Text variant="body" color={colors.textMuted}>Status</Text>
            <StatusPill
              tone={
                order.status === 'delivered'
                  ? 'success'
                  : order.status === 'cancelled'
                    ? 'danger'
                    : 'neutral'
              }
              label={order.status.toUpperCase()}
            />
          </View>
          <View style={styles.statusRow}>
            <Text variant="body" color={colors.textMuted}>Agreed Price</Text>
            <Text variant="headline" color={colors.money}>
              GH₵ {priceGhs}
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
          <Text variant="headline" color={colors.text} style={{ marginBottom: space[2] }}>Route</Text>
          <RouteSummary
            pickupText={order.pickup?.text || 'Pickup Location'}
            dropoffText={order.dropoff?.text || 'Drop-off Location'}
            distanceKm={order.distanceMeters ? order.distanceMeters / 1000 : undefined}
          />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, gap: space[2] }]}>
          <Text variant="headline" color={colors.text}>Receiver Details</Text>
          <Text variant="body" color={colors.text}>
            {order.receiverName || 'Receiver'} ({order.receiverPhone || 'No phone'})
          </Text>
        </View>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: { padding: 4 },
  container: { flexGrow: 1 },
  card: {
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
})
