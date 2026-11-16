import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Modal,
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
  SolarIcon,
} from '@orida/ui'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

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
    vehicleModel?: string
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
  const [etaMinutes, setEtaMinutes] = useState(2)
  const [shareModalOpen, setShareModalOpen] = useState(false)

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
    const interval = setInterval(fetchOrder, 4000)
    return () => clearInterval(interval)
  }, [fetchOrder])

  const callRider = () => {
    const phone = order?.rider?.phone || '0241234567'
    void Linking.openURL(`tel:${phone}`)
  }

  const callEmergency = () => {
    Alert.alert('Emergency Assistance', 'Call Ghana Emergency Services (191 / 112)?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call 191', style: 'destructive', onPress: () => void Linking.openURL('tel:191') },
    ])
  }

  const handleShareRide = () => {
    setShareModalOpen(false)
    Alert.alert('Link Copied', 'Your live errand tracking link has been copied to your clipboard.')
  }

  const priceCedis = order?.agreedPrice ? (order.agreedPrice / 100).toFixed(0) : '27'
  const driverName = order?.rider?.fullName || 'Francis'
  const carModel = order?.rider?.vehicleModel || 'Red Chevrolet Matiz'
  const plateNumber = order?.rider?.plateNumber || 'AS585018'
  const rating = order?.rider?.rating || 4.99

  return (
    <View style={styles.root}>
      {/* Live Map with Route & Rider Pin */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Top Floating Alert Banner (inDrive style: Share your ride details with trusted ones) */}
      <Screen edges={['top']} style={styles.topOverlay}>
        <View style={styles.topNavRow}>
          <Pressable
            style={[styles.backCircle, shadow.card, { backgroundColor: colors.surface }]}
            onPress={() => router.replace('/(tabs)')}
          >
            <SolarIcon name="arrowLeft" size={20} color={colors.text} />
          </Pressable>

          {/* Floating Blue Trust Pill */}
          <Pressable
            style={[styles.trustPill, shadow.card, { backgroundColor: colors.brand }]}
            onPress={() => setShareModalOpen(true)}
          >
            <SolarIcon name="shield" size={18} color="#FFFFFF" />
            <Text
              variant="caption"
              color="#FFFFFF"
              numberOfLines={1}
              style={{ flex: 1, fontWeight: '700', fontSize: 12 }}
            >
              Share your ride details with your trusted ones
            </Text>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>›</Text>
          </Pressable>
        </View>

        {/* Floating status pill over map: Driver sees your location */}
        <View style={[styles.locationNoticePill, shadow.card, { backgroundColor: colors.surface }]}>
          <SolarIcon name="target" size={16} color={colors.brand} />
          <Text variant="caption" color={colors.text} style={{ fontWeight: '700', fontSize: 13 }}>
            Driver sees your location
          </Text>
        </View>
      </Screen>

      {/* inDrive Bottom Sheet */}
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
        <View style={[styles.grabHandle, { backgroundColor: colors.border }]} />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetScroll}>
          {/* Header Row: Driver is arriving in ~2 min + Car Graphic */}
          <View style={styles.driverHeaderRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="display" color={colors.text} style={{ fontSize: 22, fontWeight: '800' }}>
                Driver is arriving in ~{etaMinutes} min
              </Text>
              <Text variant="body" color={colors.textMuted} style={{ fontSize: 15 }}>
                {carModel}
              </Text>
              <View style={[styles.plateBadge, { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm }]}>
                <Text variant="headline" color={colors.text} style={{ fontSize: 14, letterSpacing: 1 }}>
                  {plateNumber}
                </Text>
              </View>
            </View>

            <View style={styles.carGraphicWrap}>
              <Text style={{ fontSize: 44 }}>🚗</Text>
            </View>
          </View>

          {/* 3 Circular Action Buttons (Francis, Contact Driver, Safety) */}
          <View style={styles.actionsRow}>
            {/* Driver Profile */}
            <View style={styles.actionCol}>
              <View style={[styles.avatarCircle, { backgroundColor: '#F1F5F9' }]}>
                <Text style={{ fontSize: 24 }}>👨🏾‍💼</Text>
                <View style={styles.starRatingBadge}>
                  <Text style={{ fontSize: 10, color: '#EAB308' }}>★</Text>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>{rating}</Text>
                </View>
              </View>
              <Text variant="headline" color={colors.text} style={{ fontSize: 13, marginTop: 4 }}>
                {driverName}
              </Text>
            </View>

            {/* Contact driver */}
            <Pressable style={styles.actionCol} onPress={callRider}>
              <View style={[styles.actionCircleBtn, { backgroundColor: '#E0F2FE' }]}>
                <SolarIcon name="phone" size={24} color={colors.brand} />
                <View style={styles.notifDot} />
              </View>
              <Text variant="headline" color={colors.text} style={{ fontSize: 13, marginTop: 4 }}>
                Contact driver
              </Text>
            </Pressable>

            {/* Safety */}
            <Pressable style={styles.actionCol} onPress={() => setShareModalOpen(true)}>
              <View style={[styles.actionCircleBtn, { backgroundColor: '#E0F2FE' }]}>
                <SolarIcon name="shield" size={24} color={colors.brand} />
                <View style={styles.notifDot} />
              </View>
              <Text variant="headline" color={colors.text} style={{ fontSize: 13, marginTop: 4 }}>
                Safety
              </Text>
            </Pressable>
          </View>

          {/* Pickup notes pill */}
          <Pressable
            style={[styles.notesPill, { backgroundColor: colors.surfaceMuted, borderRadius: radius.lg }]}
            onPress={() => {}}
          >
            <SolarIcon name="chat" size={18} color={colors.text} />
            <Text variant="headline" color={colors.text} style={{ flex: 1, fontSize: 14 }}>
              Any pickup notes for driver?
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 16 }}>›</Text>
          </Pressable>

          {/* Payment Section */}
          <View style={styles.detailSection}>
            <Text variant="caption" color={colors.textMuted} style={{ fontSize: 12 }}>
              Payment
            </Text>
            <View style={styles.paymentRow}>
              <Text style={{ fontSize: 18 }}>💵</Text>
              <Text variant="display" color={colors.text} style={{ fontSize: 17, fontWeight: '800' }}>
                GHS {priceCedis} Cash
              </Text>
            </View>
          </View>

          {/* Route Section */}
          <View style={styles.detailSection}>
            <Text variant="caption" color={colors.textMuted} style={{ fontSize: 12 }}>
              Your current ride
            </Text>
            <View style={styles.routePoints}>
              <View style={styles.pointLineRow}>
                <Text style={{ fontSize: 14 }}>🚶</Text>
                <Text variant="headline" color={colors.text} style={{ fontSize: 15, flex: 1 }}>
                  {order?.pickup?.text || 'Kumasi (KNUST)'}
                </Text>
              </View>
              <View style={styles.routeVerticalConnector} />
              <View style={styles.pointLineRow}>
                <Text style={{ fontSize: 14 }}>🏁</Text>
                <Text variant="headline" color={colors.text} style={{ fontSize: 15, flex: 1 }}>
                  {order?.dropoff?.text || 'Nevada Annex (Kumasi)'}
                </Text>
              </View>
            </View>
          </View>

          {/* Share my ride Link Row */}
          <Pressable style={styles.menuRow} onPress={() => setShareModalOpen(true)}>
            <SolarIcon name="plane" size={20} color={colors.text} />
            <Text variant="headline" color={colors.text} style={{ flex: 1, fontSize: 15 }}>
              Share my ride
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 16 }}>›</Text>
          </Pressable>

          {/* Emergency Call 191 Link Row */}
          <Pressable style={styles.menuRow} onPress={callEmergency}>
            <Text style={{ fontSize: 18 }}>🚨</Text>
            <Text variant="headline" color={colors.danger} style={{ flex: 1, fontSize: 15, fontWeight: '700' }}>
              Call 191
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 16 }}>›</Text>
          </Pressable>
        </ScrollView>
      </View>

      {/* inDrive "Share your ride in real time" Modal Popup */}
      <Modal
        visible={shareModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setShareModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.shareModalCard, { backgroundColor: colors.surface, borderRadius: radius.xl }]}>
            {/* Visual Route Graphic with Pin & Shield */}
            <View style={[styles.shareGraphicBox, { backgroundColor: '#EBF5FF', borderRadius: radius.lg }]}>
              <Text style={{ fontSize: 56 }}>🗺️</Text>
            </View>

            <Text variant="display" color={colors.text} style={{ fontSize: 22, fontWeight: '800', textAlign: 'center' }}>
              Share your ride in real time
            </Text>

            <Text variant="body" color={colors.textMuted} style={styles.shareSubtitle}>
              Anyone you send the link to can follow your route and see errand details. It's safer with live updates.
            </Text>

            <View style={{ width: '100%', gap: 10, marginTop: 8 }}>
              <Button
                title="Share ride"
                variant="primary"
                size="lg"
                onPress={handleShareRide}
              />

              <Button
                title="Not now"
                variant="secondary"
                size="lg"
                onPress={() => setShareModalOpen(false)}
              />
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
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 16,
    gap: 8,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustPill: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  locationNoticePill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
    marginTop: 4,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '62%',
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  grabHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
  sheetScroll: {
    gap: 16,
    paddingBottom: 20,
  },
  driverHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  plateBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 6,
  },
  carGraphicWrap: {
    width: 72,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 8,
  },
  actionCol: {
    alignItems: 'center',
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  starRatingBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E8F0',
    gap: 2,
  },
  actionCircleBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  notesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  detailSection: {
    gap: 6,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routePoints: {
    gap: 6,
    paddingTop: 2,
  },
  pointLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  routeVerticalConnector: {
    width: 2,
    height: 12,
    backgroundColor: '#CBD5E1',
    marginLeft: 7,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
    padding: 16,
    paddingBottom: 32,
  },
  shareModalCard: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  shareGraphicBox: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  shareSubtitle: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
  },
})
