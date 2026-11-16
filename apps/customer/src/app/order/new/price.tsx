import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native'
import { MapCanvas } from '@/components/map-canvas'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import {
  Screen,
  useTheme,
  Text,
  Button,
  SolarIcon,
  Banner,
} from '@orida/ui'

const VEHICLE_OPTIONS = [
  { id: 'couriers', title: 'Couriers', subtitle: 'Parcels up to 20kg', emoji: '📦', time: '2-4 min', priceGhs: 25 },
  { id: 'ride', title: 'Ride', subtitle: '4 · 3 min · Affordable fares', emoji: '🚗', time: '3 min', priceGhs: 27 },
  { id: 'ride_plus', title: 'Ride+', subtitle: '4 · Better cars', emoji: '✨', time: '5 min', priceGhs: 30 },
]

export default function NewOrderPriceScreen() {
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius, shadow } = useTheme()

  const pickup = useDraftOrderStore((s) => s.pickup)
  const dropoff = useDraftOrderStore((s) => s.dropoff)
  const packageSize = useDraftOrderStore((s) => s.packageSize)
  const packageNote = useDraftOrderStore((s) => s.packageNote)
  const receiverName = useDraftOrderStore((s) => s.receiverName)
  const receiverPhone = useDraftOrderStore((s) => s.receiverPhone)
  const pickupAccuracy = useDraftOrderStore((s) => s.pickupAccuracy)
  const quote = useDraftOrderStore((s) => s.quote)
  const setQuote = useDraftOrderStore((s) => s.setQuote)
  const proposedPrice = useDraftOrderStore((s) => s.proposedPrice)
  const setProposedPrice = useDraftOrderStore((s) => s.setProposedPrice)

  const [selectedVehicle, setSelectedVehicle] = useState('couriers')
  const [autoAccept, setAutoAccept] = useState(false)
  const [loadingQuote, setLoadingQuote] = useState(!quote)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchQuote = useCallback(async () => {
    if (!pickup || !dropoff) return
    setError(null)
    setLoadingQuote(true)
    const res = await client.v1.quotes.post({
      pickup: pickup.placeId
        ? { placeId: pickup.placeId, text: `${pickup.text} · ${pickup.landmark || ''}` }
        : { lat: pickup.lat, lng: pickup.lng, text: `${pickup.text} · ${pickup.landmark || ''}` },
      dropoff: dropoff.placeId
        ? { placeId: dropoff.placeId, text: `${dropoff.text} · ${dropoff.landmark || ''}` }
        : { lat: dropoff.lat, lng: dropoff.lng, text: `${dropoff.text} · ${dropoff.landmark || ''}` },
      packageSize,
    })
    setLoadingQuote(false)

    if (!res.data) {
      setError(errorMessage(res, 'Could not calculate trip price.'))
      return
    }

    setQuote(res.data)
  }, [client, pickup, dropoff, packageSize, setQuote])

  useEffect(() => {
    if (!quote) {
      void fetchQuote()
    }
  }, [quote, fetchQuote])

  const minPrice = quote?.price.min ?? 1700
  const maxPrice = quote?.price.max ?? 5000
  const currentPrice = proposedPrice ?? quote?.price.suggested ?? 2700

  const handlePriceStep = (delta: number) => {
    const next = Math.max(minPrice, Math.min(maxPrice, currentPrice + delta))
    setProposedPrice(next)
  }

  const handleSubmit = async () => {
    if (!pickup || !dropoff) return
    setError(null)
    setSubmitting(true)

    try {
      const res = await client.v1.orders.post({
        pickup: {
          lat: pickup.lat,
          lng: pickup.lng,
          text: `${pickup.text} · ${pickup.landmark || ''}`,
        },
        dropoff: {
          lat: dropoff.lat,
          lng: dropoff.lng,
          text: `${dropoff.text} · ${dropoff.landmark || ''}`,
        },
        packageSize,
        packageNote: packageNote || null,
        receiverName: receiverName || 'Self',
        receiverPhone: receiverPhone || '0241234567',
        pickupAccuracy,
        proposedPrice: currentPrice,
      })

      if (!res.data) {
        setError(errorMessage(res, 'Failed to create errand request.'))
        return
      }

      const orderId = (res.data as any).id
      router.replace(`/order/${orderId}/searching`)
    } catch (err: any) {
      setError(err?.message || 'Could not dispatch order.')
    } finally {
      setSubmitting(false)
    }
  }

  const currentCedis = (currentPrice / 100).toFixed(0)

  return (
    <View style={styles.root}>
      {/* Map Backdrop */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Floating Top Route Summary Pill */}
      <Screen edges={['top']} style={styles.topOverlay}>
        <View style={styles.topBar}>
          <Pressable
            style={[styles.backCircle, shadow.card, { backgroundColor: colors.surface }]}
            onPress={() => router.back()}
          >
            <SolarIcon name="arrowLeft" size={20} color={colors.text} />
          </Pressable>

          <Pressable
            style={[styles.routePill, shadow.card, { backgroundColor: colors.surface }]}
            onPress={() => router.push('/place-picker')}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.routePillRow}>
                <Text style={{ fontSize: 13 }}>🚶</Text>
                <Text variant="headline" numberOfLines={1} style={{ fontSize: 13 }}>
                  {pickup?.text.split(',')[0] || 'Kumasi (KNUST)'}
                </Text>
              </View>
              <View style={styles.routePillRow}>
                <Text style={{ fontSize: 13 }}>🏁</Text>
                <Text variant="headline" numberOfLines={1} style={{ fontSize: 13 }}>
                  {dropoff?.text.split(',')[0] || 'Nevada Annex'}
                </Text>
                <Text variant="caption" color={colors.textMuted} style={{ fontSize: 11 }}>
                  ~12 min
                </Text>
              </View>
            </View>
            <SolarIcon name="edit" size={16} color={colors.textMuted} />
          </Pressable>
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

        {error && <Banner tone="danger" message={error} style={{ marginBottom: 8 }} />}

        {/* Selected Vehicle Card with inDrive Stepper embedded */}
        <View style={[styles.vehicleCard, { backgroundColor: colors.surfaceMuted, borderRadius: radius.xl }]}>
          <View style={styles.vehicleHeader}>
            <View style={styles.vehicleRow}>
              <Text style={{ fontSize: 28 }}>📦</Text>
              <View style={{ gap: 2 }}>
                <Text variant="headline" color={colors.text} style={{ fontSize: 16 }}>
                  Couriers
                </Text>
                <Text variant="caption" color={colors.textMuted} style={{ fontSize: 12 }}>
                  4 · 3 min · Fast dispatch
                </Text>
              </View>
            </View>
            <Pressable
              style={[styles.editIconBtn, { backgroundColor: colors.surface }]}
              onPress={() => {}}
            >
              <SolarIcon name="edit" size={16} color={colors.text} />
            </Pressable>
          </View>

          {/* Large Fare Stepper */}
          <View style={styles.stepperContainer}>
            <Pressable
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
              onPress={() => handlePriceStep(-100)}
            >
              <Text style={styles.stepBtnText}>−</Text>
            </Pressable>

            <View style={styles.priceDisplayWrap}>
              <Text variant="display" color={colors.text} style={styles.priceDisplayText}>
                GHS {currentCedis}
              </Text>
              <Text variant="caption" color={colors.textMuted} style={{ fontSize: 12 }}>
                Recommended fare
              </Text>
            </View>

            <Pressable
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
              onPress={() => handlePriceStep(100)}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </Pressable>
          </View>
        </View>

        {/* Other Vehicle/Courier Tier Quick Selector */}
        <View style={styles.tierSelectorRow}>
          <Pressable
            style={[styles.tierRow, { borderBottomColor: colors.border }]}
            onPress={() => setSelectedVehicle('ride_plus')}
          >
            <View style={styles.tierLeft}>
              <Text style={{ fontSize: 20 }}>✨</Text>
              <View>
                <Text variant="headline" style={{ fontSize: 14 }}>Ride+ / Express</Text>
                <Text variant="caption" color={colors.textMuted}>Priority delivery</Text>
              </View>
            </View>
            <Text variant="headline" color={colors.text} style={{ fontSize: 15 }}>
              GHS 30
            </Text>
          </Pressable>
        </View>

        {/* Auto-accept toggle (inDrive screenshot feature) */}
        <View style={styles.autoAcceptRow}>
          <SolarIcon name="plane" size={20} color={colors.brand} />
          <Text variant="headline" color={colors.text} style={{ fontSize: 14, flex: 1 }}>
            Auto-accept offer of GHS {currentCedis} up to 5 min away
          </Text>
          <Switch
            value={autoAccept}
            onValueChange={setAutoAccept}
            trackColor={{ false: colors.border, true: colors.brand }}
            thumbColor={colors.surface}
          />
        </View>

        {/* inDrive Bottom CTA */}
        <View style={styles.ctaRow}>
          <View style={[styles.cashBadge, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}>
            <Text style={{ fontSize: 16 }}>💵</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title="Find drivers"
              variant="primary"
              size="lg"
              loading={submitting || loadingQuote}
              onPress={handleSubmit}
            />
          </View>
        </View>
      </View>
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
  },
  topBar: {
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
  routePill: {
    flex: 1,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  routePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    marginBottom: 10,
  },
  vehicleCard: {
    padding: 16,
    gap: 16,
  },
  vehicleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 24,
    fontWeight: '700',
  },
  priceDisplayWrap: {
    alignItems: 'center',
    gap: 2,
  },
  priceDisplayText: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tierSelectorRow: {
    marginTop: 6,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tierLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  autoAcceptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  cashBadge: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
