import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import {
  Screen,
  useTheme,
  Text,
  Button,
  StatusPill,
  SolarIcon,
} from '@orida/ui'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

interface ActiveOrder {
  id: string
  status: 'searching' | 'confirmed' | 'in_transit' | 'delivered' | 'completed' | 'cancelled'
  shortId?: string
  agreedPrice?: number
  pickup: { text: string }
  dropoff: { text: string }
}

const SERVICES = [
  { id: 'courier', name: 'Couriers', subtitle: 'Parcels & goods', icon: 'box' as const, emoji: '📦' },
  { id: 'ride', name: 'Ride', subtitle: '4 · 3 min', icon: 'routing' as const, emoji: '🚗' },
  { id: 'ride_plus', name: 'Ride+', subtitle: 'Better cars', icon: 'star' as const, emoji: '✨' },
  { id: 'pragya', name: 'Pragya', subtitle: 'Tricycle · 3', icon: 'mapPin' as const, emoji: '🛺' },
]

const QUICK_DESTINATIONS = [
  { id: '1', title: 'Nevada Annex', subtitle: 'Kumasi', isRecent: true },
  { id: '2', title: 'Brunei Complex', subtitle: 'KNUST Campus', isRecent: false },
  { id: '3', title: 'Evandi Hostel', subtitle: 'Ayeduase, Kumasi', isRecent: false },
  { id: '4', title: 'Royal Basin Resort', subtitle: 'Oduom, Kumasi', isRecent: false },
]

export default function CustomerHomeScreen() {
  const router = useRouter()
  const { client, session, signOut } = useAuth()
  const { colors, space, radius, shadow } = useTheme()
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null)
  const [selectedService, setSelectedService] = useState('courier')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const resetDraft = useDraftOrderStore((s) => s.reset)
  const setDropoff = useDraftOrderStore((s) => s.setDropoff)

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

  const startNewOrder = (presetDropoff?: { title: string; subtitle: string }) => {
    resetDraft()
    if (presetDropoff) {
      setDropoff({
        text: `${presetDropoff.title}, ${presetDropoff.subtitle}`,
        lat: 6.6745,
        lng: -1.5716,
      })
    }
    router.push('/order/new')
  }

  const resumeActiveOrder = () => {
    if (!activeOrder) return
    router.push(`/order/${activeOrder.id}`)
  }

  const userFullName = session?.user?.fullName || 'Benjamin Etornam'
  const firstName = userFullName.split(' ')[0]

  return (
    <View style={styles.root}>
      {/* Background Map View */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Floating Top Controls: Hamburger Menu + Floating Pickup Point Pill */}
      <Screen edges={['top']} style={styles.floatingTopBar}>
        <View style={styles.topRow}>
          <Pressable
            style={[styles.circleBtn, shadow.card, { backgroundColor: colors.surface }]}
            onPress={() => setDrawerOpen(true)}
            accessibilityLabel="Open Menu"
          >
            <SolarIcon name="menu" size={22} color={colors.text} />
          </Pressable>

          {/* inDrive Floating Pickup Badge */}
          <Pressable
            style={[styles.pickupPointPill, shadow.card, { backgroundColor: colors.surface }]}
            onPress={() => router.push({ pathname: '/place-picker', params: { field: 'pickup' } })}
          >
            <View>
              <Text variant="caption" color={colors.textMuted} style={{ fontSize: 11 }}>
                Pickup point
              </Text>
              <Text variant="headline" numberOfLines={1} style={{ fontSize: 14 }}>
                Kumasi (KNUST)
              </Text>
            </View>
            <Text variant="button" color={colors.textMuted}>›</Text>
          </Pressable>

          {/* Locate me button */}
          <Pressable
            style={[styles.circleBtn, shadow.card, { backgroundColor: colors.surface }]}
            onPress={() => {}}
            accessibilityLabel="Current Location"
          >
            <SolarIcon name="target" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* Active order banner if ongoing */}
        {activeOrder && (
          <Pressable
            style={[
              styles.activeBanner,
              shadow.lifted,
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
              Tap to view live tracking →
            </Text>
          </Pressable>
        )}
      </Screen>

      {/* inDrive Bottom Sheet / Card */}
      <View
        style={[
          styles.bottomSheet,
          shadow.lifted,
          {
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
          },
        ]}
      >
        {/* Grab Handle */}
        <View style={[styles.grabHandle, { backgroundColor: colors.border }]} />

        {/* Horizontal Category Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.serviceRow}
        >
          {SERVICES.map((s) => {
            const isSelected = selectedService === s.id
            return (
              <Pressable
                key={s.id}
                onPress={() => setSelectedService(s.id)}
                style={[
                  styles.serviceCard,
                  {
                    backgroundColor: isSelected ? '#EBF5FF' : colors.surfaceMuted,
                    borderColor: isSelected ? colors.brand : 'transparent',
                    borderRadius: radius.lg,
                  },
                ]}
              >
                <Text style={styles.serviceEmoji}>{s.emoji}</Text>
                <Text
                  variant="headline"
                  color={isSelected ? colors.brand : colors.text}
                  style={{ fontSize: 13, fontWeight: '700' }}
                >
                  {s.name}
                </Text>
                <Text variant="caption" color={colors.textMuted} style={{ fontSize: 11 }}>
                  {s.subtitle}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {/* Big inDrive Search Bar: "Where to & for how much?" */}
        <Pressable
          style={[styles.searchPill, { backgroundColor: colors.surfaceMuted, borderRadius: radius.full }]}
          onPress={() => startNewOrder()}
        >
          <SolarIcon name="search" size={22} color={colors.text} />
          <Text variant="headline" color={colors.text} style={{ fontSize: 16, fontWeight: '600', flex: 1 }}>
            Where to & for how much?
          </Text>
        </Pressable>

        {/* Quick Destinations / Recents List */}
        <View style={styles.destinationList}>
          {QUICK_DESTINATIONS.map((dest) => (
            <Pressable
              key={dest.id}
              style={[styles.destRow, { borderBottomColor: colors.border }]}
              onPress={() => startNewOrder(dest)}
            >
              <View style={[styles.destIconWrap, { backgroundColor: colors.surfaceMuted, borderRadius: radius.full }]}>
                <SolarIcon
                  name={dest.isRecent ? 'clock' : 'mapPin'}
                  size={16}
                  color={colors.textMuted}
                />
              </View>
              <View style={styles.destTextWrap}>
                <Text variant="headline" color={colors.text} style={{ fontSize: 15 }}>
                  {dest.title}
                </Text>
                <Text variant="caption" color={colors.textMuted}>
                  {dest.subtitle}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      {/* inDrive Side Navigation Drawer Modal */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerBackdrop}>
          <Pressable style={styles.drawerOverlay} onPress={() => setDrawerOpen(false)} />
          <View style={[styles.drawerContent, { backgroundColor: colors.surface }]}>
            {/* User Profile Header */}
            <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
              <View style={[styles.avatarCircle, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={{ fontSize: 24 }}>👤</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="title" color={colors.text} style={{ fontSize: 17 }}>
                  {userFullName}
                </Text>
                <View style={styles.ratingRow}>
                  <Text style={{ color: '#EAB308', fontSize: 14 }}>★★★★★</Text>
                  <Text variant="caption" color={colors.textMuted} style={{ fontWeight: '700' }}>
                    5.0 (6)
                  </Text>
                </View>
              </View>
            </View>

            {/* Navigation Links */}
            <ScrollView style={styles.drawerScroll} contentContainerStyle={{ gap: 4 }}>
              <Pressable
                style={styles.drawerRow}
                onPress={() => {
                  setDrawerOpen(false)
                  router.push('/order/new')
                }}
              >
                <SolarIcon name="box" size={20} color={colors.text} />
                <Text variant="headline" style={styles.drawerRowText}>Send Courier</Text>
              </Pressable>

              <Pressable
                style={styles.drawerRow}
                onPress={() => {
                  setDrawerOpen(false)
                  router.push('/(tabs)/orders')
                }}
              >
                <SolarIcon name="orders" size={20} color={colors.text} />
                <Text variant="headline" style={styles.drawerRowText}>Order history</Text>
              </Pressable>

              <Pressable
                style={styles.drawerRow}
                onPress={() => {
                  setDrawerOpen(false)
                  router.push('/profile/places')
                }}
              >
                <SolarIcon name="bookmark" size={20} color={colors.text} />
                <Text variant="headline" style={styles.drawerRowText}>Saved places</Text>
              </Pressable>

              <Pressable
                style={styles.drawerRow}
                onPress={() => {
                  setDrawerOpen(false)
                  router.push('/profile/notifications')
                }}
              >
                <SolarIcon name="bell" size={20} color={colors.text} />
                <Text variant="headline" style={styles.drawerRowText}>Notifications</Text>
              </Pressable>

              <Pressable
                style={styles.drawerRow}
                onPress={() => {
                  setDrawerOpen(false)
                  router.push('/profile/legal')
                }}
              >
                <SolarIcon name="shield" size={20} color={colors.text} />
                <Text variant="headline" style={styles.drawerRowText}>Safety</Text>
              </Pressable>

              <Pressable
                style={styles.drawerRow}
                onPress={() => {
                  setDrawerOpen(false)
                  router.push('/profile/help')
                }}
              >
                <SolarIcon name="phone" size={20} color={colors.text} />
                <Text variant="headline" style={styles.drawerRowText}>Support & Help</Text>
              </Pressable>
            </ScrollView>

            {/* Driver Mode CTA & Logout */}
            <View style={[styles.drawerFooter, { borderTopColor: colors.border }]}>
              <Button
                title="Driver mode"
                variant="primary"
                size="lg"
                onPress={() => {
                  setDrawerOpen(false)
                }}
              />
              <Pressable
                style={{ alignItems: 'center', paddingVertical: 8 }}
                onPress={() => {
                  setDrawerOpen(false)
                  void signOut()
                }}
              >
                <Text variant="small" color={colors.danger} style={{ fontWeight: '700' }}>
                  Log out
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mapContainer: { ...StyleSheet.absoluteFill },
  map: { ...StyleSheet.absoluteFill },
  floatingTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupPointPill: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  activeBanner: {
    marginTop: 10,
    padding: 14,
    borderWidth: 1.5,
    gap: 4,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  grabHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  serviceRow: {
    gap: 8,
    paddingBottom: 14,
  },
  serviceCard: {
    width: 96,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    gap: 3,
  },
  serviceEmoji: {
    fontSize: 24,
    marginBottom: 2,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
    marginBottom: 12,
  },
  destinationList: {
    gap: 2,
  },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  destIconWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destTextWrap: {
    flex: 1,
    gap: 1,
  },
  // Drawer
  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  drawerOverlay: {
    flex: 1,
  },
  drawerContent: {
    width: SCREEN_WIDTH * 0.78,
    height: '100%',
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 20,
    borderBottomWidth: 1,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  drawerScroll: {
    flex: 1,
    marginVertical: 16,
  },
  drawerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 14,
  },
  drawerRowText: {
    fontSize: 16,
    fontWeight: '600',
  },
  drawerFooter: {
    paddingTop: 16,
    borderTopWidth: 1,
    gap: 8,
  },
})
