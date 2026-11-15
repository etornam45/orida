import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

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
    const interval = setInterval(fetchOrder, 5000) // 5s fallback polling
    return () => clearInterval(interval)
  }, [fetchOrder])

  const callRider = () => {
    if (order?.rider?.phone) {
      void Linking.openURL(`tel:${order.rider.phone}`)
    }
  }

  const handleDispute = () => {
    router.push({
      pathname: '/(modals)/dispute',
      params: { orderId: id },
    })
  }

  const handleCancel = () => {
    router.push({
      pathname: '/(modals)/cancel',
      params: { orderId: id },
    })
  }

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  const statusLabel =
    order.status === 'confirmed'
      ? 'Rider on the way to pickup'
      : order.status === 'in_transit'
        ? 'Package in transit to drop-off'
        : 'Delivery completed'

  return (
    <View style={styles.container}>
      {/* Map View */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Floating Header */}
      <SafeAreaView style={styles.floatingHeader} edges={['top']}>
        <Pressable style={styles.iconCircle} onPress={() => router.replace('/(tabs)/home')}>
          <Text style={styles.iconText}>←</Text>
        </Pressable>
        <Pressable style={styles.reportPill} onPress={handleDispute}>
          <Text style={styles.reportText}>⚠ Report</Text>
        </Pressable>
      </SafeAreaView>

      {/* Draggable Bottom Info Sheet */}
      <View style={styles.bottomSheet}>
        <View style={styles.sheetHandle} />

        <ScrollView contentContainerStyle={styles.sheetContent}>
          {/* Status Header */}
          <View style={styles.statusRow}>
            <View>
              <Text style={styles.statusTitle}>{statusLabel}</Text>
              <Text style={styles.etaText}>Estimated arrival: ~7 mins</Text>
            </View>
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>

          {/* Rider Reveal Card */}
          <View style={styles.riderCard}>
            <View style={styles.riderAvatar}>
              <Text style={styles.avatarLetter}>
                {(order.rider?.fullName || 'R')[0]}
              </Text>
            </View>
            <View style={styles.riderInfo}>
              <Text style={styles.riderName}>{order.rider?.fullName || 'Yaw Mensah'}</Text>
              <Text style={styles.riderPlate}>
                {order.rider?.plateNumber || 'GAR 1234-21'} · ★ {order.rider?.rating || '4.8'}
              </Text>
            </View>
            <Pressable style={styles.callButton} onPress={callRider}>
              <Text style={styles.callIcon}>📞</Text>
              <Text style={styles.callText}>Call</Text>
            </Pressable>
          </View>

          {/* Delivery Code Display */}
          <View style={styles.codeCard}>
            <Text style={styles.codeLabel}>Delivery Code (Share with receiver)</Text>
            <View style={styles.codeBoxes}>
              {(order.deliveryCode || '4829')
                .slice(0, 4)
                .split('')
                .map((char, index) => (
                  <View key={index} style={styles.codeBox}>
                    <Text style={styles.codeChar}>{char}</Text>
                  </View>
                ))}
            </View>
            <Text style={styles.codeHelp}>
              The receiver must provide this 4-digit code to the rider to complete delivery.
            </Text>
          </View>

          {/* Payment Notice Banner */}
          <View style={styles.paymentBanner}>
            <Text style={styles.paymentBannerText}>
              Agreed GH₵ {(((order.agreedPrice ?? 2500)) / 100).toFixed(0)}: Pay rider in cash or MoMo on arrival.
            </Text>
          </View>

          {/* Route Milestones */}
          <View style={styles.timeline}>
            <View style={styles.timelineRow}>
              <Text style={styles.timelineDotActive}>●</Text>
              <Text style={styles.timelineLabelActive}>Order Confirmed</Text>
            </View>
            <View style={styles.timelineRow}>
              <Text
                style={
                  order.status === 'in_transit' || order.status === 'delivered'
                    ? styles.timelineDotActive
                    : styles.timelineDotInactive
                }
              >
                ●
              </Text>
              <Text
                style={
                  order.status === 'in_transit' || order.status === 'delivered'
                    ? styles.timelineLabelActive
                    : styles.timelineLabelInactive
                }
              >
                Picked up
              </Text>
            </View>
            <View style={styles.timelineRow}>
              <Text
                style={
                  order.status === 'delivered'
                    ? styles.timelineDotActive
                    : styles.timelineDotInactive
                }
              >
                ●
              </Text>
              <Text
                style={
                  order.status === 'delivered'
                    ? styles.timelineLabelActive
                    : styles.timelineLabelInactive
                }
              >
                Delivered
              </Text>
            </View>
          </View>

          {/* Cancel option */}
          <Pressable style={styles.cancelLink} onPress={handleCancel}>
            <Text style={styles.cancelLinkText}>Cancel order</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  mapContainer: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconText: { fontSize: 20, color: colors.text, fontWeight: '700' },
  reportPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reportText: { color: colors.danger, fontWeight: '700', fontSize: 13 },
  bottomSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    maxHeight: '65%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  sheetContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  etaText: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    gap: 4,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  liveText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    borderRadius: radius.md,
    gap: spacing.md,
  },
  riderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: colors.primaryText, fontSize: 18, fontWeight: '700' },
  riderInfo: { flex: 1 },
  riderName: { fontSize: 15, fontWeight: '700', color: colors.text },
  riderPlate: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    gap: 6,
  },
  callIcon: { fontSize: 14 },
  callText: { color: colors.primaryText, fontSize: 13, fontWeight: '700' },
  codeCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  codeLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  codeBoxes: { flexDirection: 'row', gap: spacing.sm },
  codeBox: {
    width: 44,
    height: 50,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeChar: { fontSize: 24, fontWeight: '800', color: colors.primary },
  codeHelp: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  paymentBanner: {
    backgroundColor: '#FEF08A',
    padding: spacing.md,
    borderRadius: radius.md,
  },
  paymentBannerText: { fontSize: 13, fontWeight: '700', color: '#713F12', textAlign: 'center' },
  timeline: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timelineDotActive: { color: colors.primary, fontSize: 16 },
  timelineDotInactive: { color: colors.border, fontSize: 16 },
  timelineLabelActive: { fontSize: 12, fontWeight: '700', color: colors.text },
  timelineLabelInactive: { fontSize: 12, color: colors.textMuted },
  cancelLink: { alignSelf: 'center', paddingVertical: spacing.xs },
  cancelLinkText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
