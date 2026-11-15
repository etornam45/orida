import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/button'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import { colors, radius, spacing, type } from '@/theme'

function cedis(pesewas: number): string {
  return `GH₵ ${(pesewas / 100).toFixed(0)}`
}

export default function NewOrderPriceScreen() {
  const router = useRouter()
  const { client } = useAuth()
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

  // Stepper increment / decrement (e.g. 100 pesewas = 1 GH₵ step)
  const stepAmount = 100
  const minPrice = quote?.price.min ?? 1500
  const maxPrice = quote?.price.max ?? 5000
  const currentPrice = proposedPrice ?? quote?.price.suggested ?? minPrice

  const handleDecrement = () => {
    if (currentPrice - stepAmount >= minPrice) {
      setProposedPrice(currentPrice - stepAmount)
    }
  }

  const handleIncrement = () => {
    if (currentPrice + stepAmount <= maxPrice) {
      setProposedPrice(currentPrice + stepAmount)
    }
  }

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
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.stepIndicator}>
          <View style={styles.stepDot} />
          <View style={styles.stepDot} />
          <View style={styles.stepDot} />
          <View style={[styles.stepDot, styles.stepActive]} />
        </View>

        {/* Route Summary */}
        <View style={styles.summaryCard}>
          <Pressable style={styles.routeRow} onPress={() => router.push('/order/new/pickup')}>
            <Text style={styles.pickupDot}>●</Text>
            <View style={styles.routeTextContainer}>
              <Text style={styles.routePointTitle} numberOfLines={1}>
                {pickup?.text || 'Pickup'}
              </Text>
              <Text style={styles.routePointLandmark} numberOfLines={1}>
                {pickup?.landmark}
              </Text>
            </View>
            <Text style={styles.editAction}>Edit</Text>
          </Pressable>

          <View style={styles.routeDivider} />

          <Pressable style={styles.routeRow} onPress={() => router.push('/order/new/dropoff')}>
            <Text style={styles.dropoffDot}>■</Text>
            <View style={styles.routeTextContainer}>
              <Text style={styles.routePointTitle} numberOfLines={1}>
                {dropoff?.text || 'Drop-off'}
              </Text>
              <Text style={styles.routePointLandmark} numberOfLines={1}>
                {dropoff?.landmark}
              </Text>
            </View>
            <Text style={styles.editAction}>Edit</Text>
          </Pressable>

          {quote && (
            <View style={styles.distanceBadge}>
              <Text style={styles.distanceText}>
                {(quote.distanceM / 1000).toFixed(1)} km trip
              </Text>
            </View>
          )}
        </View>

        {loadingQuote ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingText}>Calculating recommended price...</Text>
          </View>
        ) : (
          <View style={styles.pricingCard}>
            <Text style={styles.stepperLabel}>Propose Your Price</Text>

            {/* Stepper with Gold Block */}
            <View style={styles.stepperContainer}>
              <Pressable
                style={[
                  styles.stepBtn,
                  currentPrice <= minPrice && styles.stepBtnDisabled,
                ]}
                onPress={handleDecrement}
                disabled={currentPrice <= minPrice}
              >
                <Text style={styles.stepBtnText}>⊖</Text>
              </Pressable>

              <View style={styles.goldPriceBlock}>
                <Text style={styles.goldPrice}>{cedis(currentPrice)}</Text>
              </View>

              <Pressable
                style={[
                  styles.stepBtn,
                  currentPrice >= maxPrice && styles.stepBtnDisabled,
                ]}
                onPress={handleIncrement}
                disabled={currentPrice >= maxPrice}
              >
                <Text style={styles.stepBtnText}>⊕</Text>
              </Pressable>
            </View>

            <Text style={styles.allowedRange}>
              Allowed: {cedis(minPrice)} to {cedis(maxPrice)}
            </Text>

            <Text style={styles.riderNotice}>
              Riders nearby will see your price and can offer. No upfront fee charged. Pay cash or MoMo on delivery.
            </Text>
          </View>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <View style={styles.footer}>
          <Button
            title="Find a rider"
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
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, gap: spacing.lg, flexGrow: 1 },
  stepIndicator: { flexDirection: 'row', gap: 6, marginBottom: spacing.xs },
  stepDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
  stepActive: { backgroundColor: colors.primary, width: 24 },
  summaryCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pickupDot: { color: colors.primary, fontSize: 16 },
  dropoffDot: { color: colors.danger, fontSize: 16 },
  routeTextContainer: { flex: 1 },
  routePointTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  routePointLandmark: { fontSize: 12, color: colors.textMuted },
  editAction: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  routeDivider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  distanceBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  distanceText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  loadingBox: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  loadingText: { fontSize: 14, color: colors.textMuted },
  pricingCard: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: spacing.md,
  },
  stepperLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginVertical: spacing.sm,
  },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: { opacity: 0.3 },
  stepBtnText: { fontSize: 28, color: colors.text, lineHeight: 30 },
  goldPriceBlock: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    minWidth: 150,
    alignItems: 'center',
  },
  goldPrice: { fontSize: 32, fontWeight: '800', color: '#3A2E00' },
  allowedRange: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  riderNotice: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: spacing.sm,
  },
  error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
  footer: { marginTop: 'auto', paddingTop: spacing.md },
})
