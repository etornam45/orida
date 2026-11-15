import { PACKAGE_SIZES, type PackageSize } from '@orida/shared'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import {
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
import { type QuoteResult, type TripPoint, useTrip } from '@/lib/trip'
import { colors, radius, spacing, type } from '@/theme'

interface SavedPlace {
  id: string
  label: string
  addressText: string
  landmark: string | null
  lat: number
  lng: number
  lastUsedAt: string
}

const SIZE_LABELS: Record<PackageSize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
}

function cedis(pesewas: number): string {
  return `GHS ${(pesewas / 100).toFixed(2)}`
}

function quotePoint(point: TripPoint) {
  return point.placeId
    ? { placeId: point.placeId, text: point.text }
    : { lat: point.lat, lng: point.lng, text: point.text }
}

export default function HomeScreen() {
  const router = useRouter()
  const { client, session, signOut } = useAuth()
  const {
    pickup,
    dropoff,
    packageSize,
    quote,
    setPickup,
    setDropoff,
    setPackageSize,
    setQuote,
    swap,
  } = useTrip()
  const [saved, setSaved] = useState<SavedPlace[]>([])
  const [quoting, setQuoting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      let active = true
      ;(async () => {
        const result = await client.v1.me['saved-places'].get()
        if (active && result.data) setSaved(result.data as SavedPlace[])
      })()
      return () => {
        active = false
      }
    }, [client]),
  )

  const openPicker = (field: 'pickup' | 'dropoff') => {
    router.push({ pathname: '/(app)/picker', params: { field } })
  }

  const requestQuote = async () => {
    if (!pickup || !dropoff) return
    setError(null)
    setQuoting(true)
    const result = await client.v1.quotes.post({
      pickup: quotePoint(pickup),
      dropoff: quotePoint(dropoff),
      packageSize,
    })
    setQuoting(false)

    if (!result.data) {
      setQuote(null)
      setError(errorMessage(result, 'Could not get a quote for this trip.'))
      return
    }

    setQuote(result.data as QuoteResult)
  }

  const useSaved = (place: SavedPlace, field: 'pickup' | 'dropoff') => {
    const point: TripPoint = {
      lat: place.lat,
      lng: place.lng,
      text: `${place.label} · ${place.addressText}`,
    }
    if (field === 'pickup') setPickup(point)
    else setDropoff(point)
  }

  const confirmSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in with your phone number.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ])
  }

  const name = session?.user.fullName?.split(' ')[0]

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.mark}>
              <Text style={styles.markText}>O</Text>
            </View>
            <View>
              <Text style={styles.brand}>Orida</Text>
              <Text style={type.small}>Kumasi delivery</Text>
            </View>
          </View>
          <Pressable onPress={confirmSignOut} hitSlop={10}>
            <Text style={styles.signOut}>Sign out</Text>
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={type.title}>{name ? `Hey ${name}.` : 'Where should we send it?'}</Text>
          <Text style={styles.subtitle}>
            Choose a pickup and dropoff, then get an upfront price range.
          </Text>
        </View>

        <View style={styles.routeCard}>
          <Pressable style={styles.pointRow} onPress={() => openPicker('pickup')}>
            <View style={[styles.dot, styles.pickupDot]} />
            <View style={styles.pointCopy}>
              <Text style={type.label}>Pickup</Text>
              <Text style={[styles.pointText, !pickup && styles.placeholder]} numberOfLines={1}>
                {pickup?.text ?? 'Choose a pickup point'}
              </Text>
            </View>
          </Pressable>

          <View style={styles.routeDivider}>
            <View style={styles.routeLine} />
            <Pressable style={styles.swapButton} onPress={swap} hitSlop={8}>
              <Text style={styles.swapText}>Swap</Text>
            </Pressable>
          </View>

          <Pressable style={styles.pointRow} onPress={() => openPicker('dropoff')}>
            <View style={[styles.dot, styles.dropoffDot]} />
            <View style={styles.pointCopy}>
              <Text style={type.label}>Dropoff</Text>
              <Text style={[styles.pointText, !dropoff && styles.placeholder]} numberOfLines={1}>
                {dropoff?.text ?? 'Choose a dropoff point'}
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={type.label}>Package size</Text>
          <View style={styles.sizes}>
            {PACKAGE_SIZES.map((size) => {
              const active = size === packageSize
              return (
                <Pressable
                  key={size}
                  onPress={() => {
                    setPackageSize(size)
                    setQuote(null)
                  }}
                  style={[styles.size, active && styles.sizeActive]}
                >
                  <Text style={[styles.sizeText, active && styles.sizeTextActive]}>
                    {SIZE_LABELS[size]}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          title="Get price"
          onPress={requestQuote}
          loading={quoting}
          disabled={!pickup || !dropoff}
        />

        {quote ? (
          <View style={styles.quoteCard}>
            <View style={styles.quoteTop}>
              <View>
                <Text style={type.label}>Estimated price</Text>
                <Text style={styles.price}>
                  {cedis(quote.price.min)} - {cedis(quote.price.max)}
                </Text>
              </View>
              <View style={styles.distancePill}>
                <Text style={styles.distanceText}>
                  {(quote.distanceM / 1000).toFixed(1)} km
                </Text>
              </View>
            </View>
            <Text style={styles.quoteNote}>
              The rider offer usually lands near {cedis(quote.price.suggested)}. You can agree on a
              final price in the app.
            </Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={type.label}>Saved places</Text>
            <Pressable onPress={() => router.push('/(app)/saved')} hitSlop={8}>
              <Text style={styles.manage}>Manage</Text>
            </Pressable>
          </View>

          {saved.length === 0 ? (
            <View style={styles.emptySaved}>
              <Text style={styles.emptyText}>
                Save home, work or a regular pickup so it is one tap away.
              </Text>
              <Button
                title="Add a saved place"
                variant="secondary"
                onPress={() => router.push('/(app)/saved')}
              />
            </View>
          ) : (
            <View style={styles.savedList}>
              {saved.map((place) => (
                <View key={place.id} style={styles.savedRow}>
                  <View style={styles.savedCopy}>
                    <Text style={styles.savedLabel}>{place.label}</Text>
                    <Text style={styles.savedAddress} numberOfLines={1}>
                      {place.addressText}
                    </Text>
                  </View>
                  <View style={styles.savedActions}>
                    <Pressable
                      onPress={() => useSaved(place, 'pickup')}
                      style={styles.savedAction}
                    >
                      <Text style={styles.savedActionText}>From</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => useSaved(place, 'dropoff')}
                      style={styles.savedAction}
                    >
                      <Text style={styles.savedActionText}>To</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { color: colors.primaryText, fontSize: 19, fontWeight: '800' },
  brand: { fontSize: 19, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  signOut: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  hero: { gap: spacing.sm },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.textMuted },
  routeCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  pickupDot: { backgroundColor: colors.primary },
  dropoffDot: { backgroundColor: colors.accent },
  pointCopy: { flex: 1, gap: 3 },
  pointText: { fontSize: 16, color: colors.text, fontWeight: '600' },
  placeholder: { color: colors.textMuted, fontWeight: '500' },
  routeDivider: { flexDirection: 'row', alignItems: 'center', paddingLeft: 5, gap: spacing.md },
  routeLine: { width: 2, height: 18, backgroundColor: colors.border },
  swapButton: { marginLeft: 'auto', paddingHorizontal: spacing.sm, paddingVertical: 4 },
  swapText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  section: { gap: spacing.md },
  sizes: { flexDirection: 'row', gap: spacing.sm },
  size: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  sizeText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  sizeTextActive: { color: colors.primary },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  quoteCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  quoteTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  price: { color: colors.primaryText, fontSize: 24, fontWeight: '800', marginTop: 4 },
  distancePill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  distanceText: { color: colors.primaryText, fontSize: 13, fontWeight: '700' },
  quoteNote: { color: 'rgba(255,255,255,0.8)', fontSize: 13, lineHeight: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  manage: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  emptySaved: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  savedList: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  savedCopy: { flex: 1, gap: 2 },
  savedLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  savedAddress: { fontSize: 13, color: colors.textMuted },
  savedActions: { flexDirection: 'row', gap: spacing.xs },
  savedAction: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  savedActionText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
})
