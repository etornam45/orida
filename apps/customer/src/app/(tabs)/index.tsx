import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import {
  useTheme,
  Text,
  Button,
  StatusPill,
  SolarIcon,
} from '@orida/ui'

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
  const { colors, space, radius, shadow } = useTheme()
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null)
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View>
          <Text variant="title">Hi, {firstName}</Text>
          <Text variant="small" color={colors.textMuted}>Greater Kumasi</Text>
        </View>
        <Pressable
          style={[styles.notifButton, { backgroundColor: colors.surfaceMuted, borderRadius: radius.full }]}
          onPress={() => router.push('/profile/notifications')}
          accessibilityLabel="Notifications"
        >
          <SolarIcon name="bell" size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Active order card if any */}
      {activeOrder && (
        <Pressable
          style={[
            styles.activeCard,
            shadow.card,
            { backgroundColor: colors.surface, borderColor: colors.brand, borderRadius: radius.lg },
          ]}
          onPress={resumeActiveOrder}
        >
          <View style={styles.activeHeader}>
            <StatusPill
              label={
                activeOrder.status === 'searching'
                  ? 'Finding rider'
                  : activeOrder.status === 'confirmed'
                    ? 'Rider on the way'
                    : 'In transit'
              }
              tone={activeOrder.status === 'searching' ? 'warning' : 'brand'}
            />
            <Text variant="caption" color={colors.brandText} style={{ fontWeight: '800' }}>
              #{activeOrder.id.slice(-5).toUpperCase()}
            </Text>
          </View>
          <Text variant="headline" numberOfLines={1}>
            To: {activeOrder.dropoff?.text || 'Dropoff location'}
          </Text>
          <Text variant="small" color={colors.brand} style={{ fontWeight: '700' }}>
            Tap to resume tracking →
          </Text>
        </Pressable>
      )}

      {/* Map is the product */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Bottom Card (Raised) */}
      <View
        style={[
          styles.bottomCard,
          shadow.lifted,
          {
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            borderColor: colors.border,
            padding: space[4],
            gap: space[3],
          },
        ]}
      >
        {/* Primary CTA: Send a package */}
        <Button
          title="▸ Send a package"
          variant="primary"
          size="lg"
          onPress={startNewOrder}
        />

        {/* Quick Saved places chips */}
        <View style={styles.chipsRow}>
          <Pressable
            style={[styles.chip, { backgroundColor: colors.surfaceMuted, borderRadius: radius.full }]}
            onPress={() => router.push('/place-picker')}
          >
            <SolarIcon name="home" size={16} color={colors.text} />
            <Text variant="small" style={{ fontWeight: '700' }}>Home</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, { backgroundColor: colors.surfaceMuted, borderRadius: radius.full }]}
            onPress={() => router.push('/place-picker')}
          >
            <SolarIcon name="box" size={16} color={colors.text} />
            <Text variant="small" style={{ fontWeight: '700' }}>Work</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, { backgroundColor: colors.surfaceMuted, borderRadius: radius.full }]}
            onPress={() => router.push('/profile/places')}
          >
            <SolarIcon name="map" size={16} color={colors.text} />
            <Text variant="small" style={{ fontWeight: '700' }}>Saved Places</Text>
          </Pressable>
        </View>

        {/* 2 Recents as ListRows */}
        <View style={styles.recentContainer}>
          <Text variant="caption" color={colors.textMuted}>Recent</Text>
          <Pressable style={styles.recentRow} onPress={startNewOrder}>
            <SolarIcon name="clock" size={18} color={colors.textMuted} />
            <View style={styles.recentTexts}>
              <Text variant="headline">Kejetia Market, Adum</Text>
              <Text variant="small" color={colors.textMuted}>Near Central Pharmacy</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  notifButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCard: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 14,
    borderWidth: 1.5,
    gap: 6,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mapContainer: { flex: 1, position: 'relative' },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bottomCard: {
    borderTopWidth: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  recentContainer: {
    gap: 4,
    marginTop: 2,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  recentTexts: { flex: 1 },
})
