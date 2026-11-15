import { KUMASI_CENTER } from '@orida/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/button'
import { MapCanvas, type MapPoint } from '@/components/map-canvas'
import { PlaceRow } from '@/components/place-row'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { getCurrentLocation } from '@/lib/location'
import { type TripPoint, useTrip } from '@/lib/trip'
import { colors, radius, spacing, type } from '@/theme'

interface PlaceResult {
  id: string
  name: string
  area: string | null
  category: string | null
  lat: number
  lng: number
  distanceM: number | null
}

function formatCoords(point: MapPoint): string {
  return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`
}

export default function PickerScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{ field?: string }>()
  const field = params.field === 'pickup' ? 'pickup' : 'dropoff'
  const { client } = useAuth()
  const trip = useTrip()
  const initial = field === 'pickup' ? trip.pickup : trip.dropoff

  const [selected, setSelected] = useState<TripPoint | null>(initial)
  const [center, setCenter] = useState<MapPoint>(initial ?? KUMASI_CENTER)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const text = query.trim()
    if (text.length < 2) {
      setResults([])
      setSearching(false)
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      setSearching(true)
      const result = await client.v1.places.search.get({
        query: { q: text, lat: center.lat, lng: center.lng, limit: 8 },
      })
      if (!active) return
      setSearching(false)
      if (result.data) setResults(result.data as PlaceResult[])
    }, 300)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query, center.lat, center.lng, client])

  const pinAndLookup = async (point: MapPoint) => {
    setError(null)
    setQuery('')
    setResults([])
    setCenter(point)
    setSelected({ ...point, text: 'Looking up this point...' })

    const result = await client.v1.places.reverse.get({
      query: { lat: point.lat, lng: point.lng, radiusM: 150 },
    })
    const place = result.data?.place

    if (place) {
      setSelected({ lat: place.lat, lng: place.lng, text: place.name, placeId: place.id })
    } else {
      setSelected({ ...point, text: formatCoords(point) })
    }
  }

  const useCurrentLocation = async () => {
    setError(null)
    setLocating(true)
    try {
      const point = await getCurrentLocation()
      await pinAndLookup(point)
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : 'Could not get location.')
    } finally {
      setLocating(false)
    }
  }

  const chooseResult = (place: PlaceResult) => {
    const point = { lat: place.lat, lng: place.lng, text: place.name, placeId: place.id }
    setSelected(point)
    setCenter({ lat: place.lat, lng: place.lng })
    setQuery('')
    setResults([])
  }

  const confirm = () => {
    if (!selected) return
    if (field === 'pickup') trip.setPickup(selected)
    else trip.setDropoff(selected)
    router.back()
  }

  return (
    <View style={styles.container}>
      <MapCanvas center={center} marker={selected} onPress={pinAndLookup} />

      <View style={[styles.searchWrap, { top: insets.top + spacing.md }]}>
        <View style={styles.searchRow}>
          <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.searchTitle}>{field === 'pickup' ? 'Pickup' : 'Dropoff'}</Text>
          <View style={styles.backSpacer} />
        </View>

        <View style={styles.searchBox}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a market, school, hotel..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searching ? <ActivityIndicator color={colors.primary} size="small" /> : null}
        </View>

        <Pressable style={styles.locationButton} onPress={useCurrentLocation} disabled={locating}>
          {locating ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <Text style={styles.locationText}>Use my current location</Text>
          )}
        </Pressable>
      </View>

      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.selectedRow}>
          <View style={styles.selectedDot} />
          <View style={styles.selectedCopy}>
            <Text style={type.label}>{field} point</Text>
            <Text style={styles.selectedText} numberOfLines={2}>
              {selected?.text ?? 'Tap the map or search for a place.'}
            </Text>
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {results.length > 0 ? (
          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            {results.map((place) => (
              <PlaceRow
                key={place.id}
                name={place.name}
                detail={place.area ?? place.category}
                distanceM={place.distanceM}
                onPress={() => chooseResult(place)}
              />
            ))}
          </ScrollView>
        ) : null}

        <Button
          title={`Use this ${field}`}
          onPress={confirm}
          disabled={!selected || selected.text === 'Looking up this point...'}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    gap: spacing.sm,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  backText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  backSpacer: { width: 52 },
  searchTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: spacing.sm },
  locationButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 34,
    justifyContent: 'center',
  },
  locationText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  sheet: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: 0,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  selectedRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  selectedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginTop: 5,
  },
  selectedCopy: { flex: 1, gap: 3 },
  selectedText: { fontSize: 16, fontWeight: '600', color: colors.text, lineHeight: 22 },
  error: { color: colors.danger, fontSize: 13 },
  results: { maxHeight: 220 },
})
