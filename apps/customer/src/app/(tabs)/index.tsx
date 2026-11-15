import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import { colors, radius, spacing, type } from '@/theme'

interface ActiveOrder {
  id: string
  status: 'searching' | 'confirmed' | 'in_transit' | 'delivered' | 'completed' | 'cancelled'
  shortId?: string
  agreedPrice?: number
  pickup: { text: string }
  dropoff: { text: string }
}

export default function CustomerHomeScreen() {
  const router = useRouter()
  const { client, session } = useAuth()
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null)
  const [loadingOrder, setLoadingOrder] = useState(true)
  const resetDraft = useDraftOrderStore((s) => s.reset)

  const loadActiveOrder = useCallback(async () => {
    try {
      const res = await client.v1.me.orders.get({
        query: { limit: 1 },
      })
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        const order = res.data[0] as unknown as ActiveOrder
        if (['searching', 'confirmed', 'in_transit'].includes(order.status)) {
          setActiveOrder(order)
          return
        }
      }
      setActiveOrder(null)
    } catch {
      setActiveOrder(null)
    } finally {
      setLoadingOrder(false)
    }
  }, [client])

  useEffect(() => {
    void loadActiveOrder()
  }, [loadActiveOrder])

  const startNewOrder = () => {
    resetDraft()
    router.push('/order/new/pickup')
  }

  const resumeActiveOrder = () => {
    if (!activeOrder) return
    router.push(`/order/${activeOrder.id}`)
  }

  const firstName = session?.user?.fullName?.split(' ')[0] || 'Kwame'

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hi, {firstName}</Text>
          <Text style={type.small}>Greater Kumasi</Text>
        </View>
        <Pressable
          style={styles.notifButton}
          onPress={() => router.push('/profile/notifications')}
          accessibilityLabel="Notifications"
        >
          <Text style={styles.notifIcon}>🔔</Text>
        </Pressable>
      </View>

      {/* Active order card if any */}
      {activeOrder && (
        <Pressable style={styles.activeCard} onPress={resumeActiveOrder}>
          <View style={styles.activeHeader}>
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>
                {activeOrder.status === 'searching'
                  ? 'Finding rider'
                  : activeOrder.status === 'confirmed'
                    ? 'Rider confirmed'
                    : 'On the way'}
              </Text>
            </View>
            <Text style={styles.activeCode}>#{activeOrder.id.slice(-5).toUpperCase()}</Text>
          </View>
          <Text style={styles.activeDestination} numberOfLines={1}>
            To: {activeOrder.dropoff?.text || 'Dropoff location'}
          </Text>
          <Text style={styles.activeAction}>Tap to view live tracking →</Text>
        </Pressable>
      )}

      {/* Map is the product */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Bottom Card */}
      <View style={styles.bottomCard}>
        <Pressable style={styles.sendButton} onPress={startNewOrder}>
          <View style={styles.sendIconCircle}>
            <Text style={styles.sendIcon}>▸</Text>
          </View>
          <View style={styles.sendTextContainer}>
            <Text style={styles.sendTitle}>Send a package</Text>
            <Text style={styles.sendSubtitle}>Get quotes and live offers from nearby riders</Text>
          </View>
        </Pressable>

        {/* Quick Saved places chips */}
        <View style={styles.chipsRow}>
          <Pressable
            style={styles.chip}
            onPress={() => router.push('/place-picker')}
          >
            <Text style={styles.chipIcon}>🏠</Text>
            <Text style={styles.chipText}>Home</Text>
          </Pressable>
          <Pressable
            style={styles.chip}
            onPress={() => router.push('/place-picker')}
          >
            <Text style={styles.chipIcon}>💼</Text>
            <Text style={styles.chipText}>Work</Text>
          </Pressable>
          <Pressable
            style={styles.chip}
            onPress={() => router.push('/profile/places')}
          >
            <Text style={styles.chipIcon}>📍</Text>
            <Text style={styles.chipText}>Saved Places</Text>
          </Pressable>
        </View>

        {/* Recent Locations */}
        <View style={styles.recentContainer}>
          <Text style={type.label}>Recent</Text>
          <Pressable
            style={styles.recentRow}
            onPress={startNewOrder}
          >
            <Text style={styles.recentPin}>🕒</Text>
            <View style={styles.recentTexts}>
              <Text style={styles.recentTitle}>Kejetia Market, Adum</Text>
              <Text style={styles.recentDesc}>Near Central Pharmacy</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
  },
  notifButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifIcon: { fontSize: 18 },
  activeCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    gap: 4,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  activeBadgeText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  activeCode: {
    color: colors.primaryText,
    fontSize: 13,
    fontWeight: '700',
  },
  activeDestination: {
    color: colors.primaryText,
    fontSize: 14,
    fontWeight: '600',
  },
  activeAction: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  mapContainer: { flex: 1, position: 'relative' },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bottomCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    padding: spacing.md,
    borderRadius: radius.md,
    gap: spacing.md,
  },
  sendIconCircle: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendIcon: {
    color: colors.primaryText,
    fontSize: 20,
    fontWeight: 'bold',
  },
  sendTextContainer: { flex: 1 },
  sendTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
  },
  sendSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    gap: 6,
  },
  chipIcon: { fontSize: 14 },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  recentContainer: {
    gap: spacing.xs,
    marginTop: 4,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: spacing.md,
  },
  recentPin: { fontSize: 16 },
  recentTexts: { flex: 1 },
  recentTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  recentDesc: {
    fontSize: 12,
    color: colors.textMuted,
  },
})
