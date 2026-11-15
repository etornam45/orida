import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import {
  Screen,
  useTheme,
  Text,
  Button,
  CodeDisplay,
  Banner,
  StatusTimeline,
} from '@orida/ui'

interface OrderDetails {
  id: string
  status: 'confirmed' | 'in_transit' | 'delivered' | 'completed' | 'cancelled'
  deliveryCode?: string
  agreedPrice?: number
  rider?: {
    id: string
    fullName: string
    phone: string
    plateNumber?: string
    rating?: number
  }
  pickup: { text: string }
  dropoff: { text: string }
}

export default function TrackOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius, shadow } = useTheme()

  const [order, setOrder] = useState<OrderDetails | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchOrder = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).get()
      if (res.data) {
        setOrder(res.data as unknown as OrderDetails)
        if ((res.data as any).status === 'delivered') {
          router.replace(`/order/${id}/rate`)
        }
      }
    } catch {
      // fallback
    } finally {
      setLoading(false)
    }
  }, [client, id, router])

  useEffect(() => {
    void fetchOrder()
    const interval = setInterval(fetchOrder, 5000)
    return () => clearInterval(interval)
  }, [fetchOrder])

  const callRider = () => {
    if (order?.rider?.phone) {
      void Linking.openURL(`tel:${order.rider.phone}`)
    }
  }

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Map: rider, pickup, drop-off */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Floating Buttons over the map with extended top safearea */}
      <Screen edges={['top']} style={styles.floatingHeader} contentStyle={styles.floatingRow}>
        <Pressable
          style={[styles.floatingCircle, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.replace('/(tabs)')}
        >
          <Text variant="button">←</Text>
        </Pressable>
        <Pressable
          style={[styles.reportPill, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.full }]}
          onPress={() =>
            router.push({
              pathname: '/(modals)/dispute',
              params: { orderId: id },
            })
          }
        >
          <Text variant="small" color={colors.danger} style={{ fontWeight: '700' }}>
            ⚠ Report
          </Text>
        </Pressable>
      </Screen>

      {/* Draggable Info Sheet */}
      <View
        style={[
          styles.bottomSheet,
          shadow.lifted,
          {
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            borderTopColor: colors.border,
          },
        ]}
      >
        <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />

        <ScrollView contentContainerStyle={{ paddingHorizontal: space[4], paddingBottom: space[8], gap: space[3] }}>
          <View style={{ gap: 2 }}>
            <Text variant="title">
              {order.status === 'confirmed' ? 'Rider on the way' : 'Package in transit'} · about 7min
            </Text>
            <Text variant="headline" color={colors.textMuted}>
              (A) {order.rider?.fullName || 'Yaw M.'} · {order.rider?.plateNumber || 'GAR 1234-21'}
            </Text>
          </View>

          <View style={styles.riderActionsRow}>
            <Text variant="body" color={colors.textMuted}>
              ★ {order.rider?.rating || 4.8}
            </Text>
            <Button
              title="📞 Call"
              variant="secondary"
              size="sm"
              onPress={callRider}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Delivery Code Display */}
          <CodeDisplay
            code={order.deliveryCode || '4829'}
            label="Delivery code"
          />

          {/* Banner: agreed price */}
          <Banner
            tone="money"
            message={`Agreed GH₵${((order.agreedPrice ?? 2800) / 100).toFixed(0)}: pay the rider cash or MoMo on delivery.`}
          />

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Status Timeline */}
          <StatusTimeline
            currentStatus={order.status === 'in_transit' ? 'in_transit' : 'confirmed'}
          />

          {/* Cancel Order */}
          <Button
            title="Cancel order"
            variant="ghost"
            size="md"
            onPress={() =>
              router.push({
                pathname: '/(modals)/cancel',
                params: { orderId: id },
              })
            }
          />
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mapContainer: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
    pointerEvents: 'box-none',
  },
  floatingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    pointerEvents: 'box-none',
  },
  floatingCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  reportPill: {
    paddingHorizontal: 14,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  bottomSheet: {
    paddingTop: 12,
    borderTopWidth: 1,
    maxHeight: '62%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  riderActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: { height: 1, marginVertical: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
