import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import {
  useTheme,
  Text,
  Button,
  PriceStepper,
  RouteSummary,
  Banner,
} from '@orida/ui'

export default function NewOrderPriceScreen() {
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()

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
  const maxPrice = quote?.price.max ?? 4000
  const currentPrice = proposedPrice ?? quote?.price.suggested ?? minPrice

  const handleSubmit = async () => {
    if (!pickup || !dropoff || !quote) return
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
        receiverName,
        receiverPhone,
        pickupAccuracy,
        proposedPrice: currentPrice,
      })

      if (!res.data) {
        setError(errorMessage(res, 'Failed to create order.'))
        setSubmitting(false)
        return
      }

      const orderId = (res.data as any).id
      router.replace(`/order/${orderId}/searching`)
    } catch (err: any) {
      setError(err?.message || 'Failed to submit order.')
      setSubmitting(false)
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text variant="button" color={colors.brand}>← Edit Details</Text>
        </Pressable>
        <Text variant="headline">Price & Confirm</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        {/* Minimal 2-Step Progress Header */}
        <View style={styles.progressRow}>
          <View style={[styles.progressPill, { backgroundColor: colors.surfaceMuted }]}>
            <Text variant="caption" color={colors.textMuted}>1. Route & Details</Text>
          </View>
          <View style={[styles.progressPill, styles.progressActive, { backgroundColor: colors.brand }]}>
            <Text variant="caption" color={colors.textInverse}>2. Price & Confirm</Text>
          </View>
        </View>

        {/* Route Summary */}
        <RouteSummary
          pickupText={pickup?.text || 'Pickup'}
          pickupLandmark={pickup?.landmark}
          dropoffText={dropoff?.text || 'Drop-off'}
          dropoffLandmark={dropoff?.landmark}
          distanceKm={quote ? quote.distanceM / 1000 : 6.2}
          onEditPickup={() => router.back()}
          onEditDropoff={() => router.back()}
        />

        {loadingQuote ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.brand} />
            <Text variant="small" color={colors.textMuted}>
              Calculating recommended price...
            </Text>
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: space[3], marginVertical: space[2] }}>
            {/* Price Stepper with gold block centerpiece */}
            <PriceStepper
              valuePesewas={currentPrice}
              minPesewas={minPrice}
              maxPesewas={maxPrice}
              onChange={setProposedPrice}
            />

            <Text variant="small" color={colors.textMuted} style={{ fontWeight: '600' }}>
              Allowed: GH₵{(minPrice / 100).toFixed(0)} to GH₵{(maxPrice / 100).toFixed(0)}
            </Text>

            <Text variant="body" color={colors.textMuted} align="center" style={{ maxWidth: 280 }}>
              Riders nearby will see your proposed price and can counter or accept.
            </Text>
          </View>
        )}

        {error ? <Banner tone="danger" message={error} /> : null}

        <View style={styles.footer}>
          <Button
            title="Find a rider"
            variant="primary"
            size="lg"
            onPress={handleSubmit}
            loading={submitting}
            disabled={loadingQuote || !quote}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 100 },
  container: { flexGrow: 1, justifyContent: 'space-between' },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
  },
  progressPill: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 999,
  },
  progressActive: {},
  loadingBox: { alignItems: 'center', padding: 24, gap: 8 },
  footer: { marginTop: 'auto', paddingTop: 16 },
})
