import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapCanvas } from '@/components/map-canvas'
import { PlaceRow } from '@/components/place-row'
import { TextField } from '@/components/text-field'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import { colors, radius, spacing, type } from '@/theme'

interface PlaceItem {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  landmark?: string
}

export default function PlacePickerModal() {
  const router = useRouter()
  const { field } = useLocalSearchParams<{ field?: 'pickup' | 'dropoff' }>()
  const { client } = useAuth()
  const setPickup = useDraftOrderStore((s) => s.setPickup)
  const setDropoff = useDraftOrderStore((s) => s.setDropoff)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceItem[]>([])
  const [searching, setSearching] = useState(false)
  const [centerPin, setCenterPin] = useState({ lat: 6.6885, lng: -1.6244 })

  const searchPlaces = useCallback(
    async (text: string) => {
      if (!text || text.length < 2) {
        setResults([])
        return
      }
      setSearching(true)
      try {
        const res = await client.v1.places.search.get({
          query: { q: text, limit: 8 },
        })
        if (res.data && Array.isArray(res.data)) {
          setResults(
            res.data.map((p: any) => ({
              id: p.id,
              name: p.name,
              address: p.address || p.name,
              lat: p.lat,
              lng: p.lng,
              landmark: p.landmark,
            })),
          )
        }
      } finally {
        setSearching(false)
      }
    },
    [client],
  )

  const selectPlace = (place: PlaceItem) => {
    const point = {
      placeId: place.id,
      lat: place.lat,
      lng: place.lng,
      text: `${place.name}, ${place.address}`,
      landmark: place.landmark,
    }
    if (field === 'dropoff') {
      setDropoff(point)
    } else {
      setPickup(point)
    }
    router.back()
  }

  const confirmCenterPin = () => {
    const point = {
      lat: centerPin.lat,
      lng: centerPin.lng,
      text: 'Pinned on map (Kumasi)',
    }
    if (field === 'dropoff') {
      setDropoff(point)
    } else {
      setPickup(point)
    }
    router.back()
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.closeBtn}>
            <Text style={styles.closeText}>✕ Close</Text>
          </Pressable>
          <Text style={type.heading}>
            Select {field === 'dropoff' ? 'Drop-off' : 'Pickup'}
          </Text>
        </View>

        <View style={styles.searchBar}>
          <TextField
            label=""
            value={query}
            onChangeText={(t) => {
              setQuery(t)
              void searchPlaces(t)
            }}
            placeholder="Search market, landmark, or street in Kumasi"
            autoFocus
          />
        </View>

        {query.length >= 2 ? (
          searching ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <Pressable style={styles.placeItem} onPress={() => selectPlace(item)}>
                  <Text style={styles.pinIcon}>📍</Text>
                  <View style={styles.placeInfo}>
                    <Text style={styles.placeName}>{item.name}</Text>
                    <Text style={styles.placeAddress}>{item.address}</Text>
                  </View>
                </Pressable>
              )}
            />
          )
        ) : (
          <View style={styles.mapPinSection}>
            <View style={styles.mapContainer}>
              <MapCanvas
                style={styles.map}
                onCenterChange={(lat, lng) => setCenterPin({ lat, lng })}
              />
              <View style={styles.fixedPinOverlay}>
                <Text style={styles.markerPin}>📍</Text>
              </View>
            </View>
            <View style={styles.confirmPinBox}>
              <Text style={styles.pinHint}>Drag the map to place the pin directly on the spot.</Text>
              <Pressable style={styles.confirmPinBtn} onPress={confirmCenterPin}>
                <Text style={styles.confirmPinBtnText}>Use Pinned Location</Text>
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  closeBtn: { paddingVertical: spacing.xs, paddingRight: spacing.sm },
  closeText: { fontSize: 16, color: colors.textMuted, fontWeight: '600' },
  searchBar: { padding: spacing.md, backgroundColor: colors.surface },
  list: { padding: spacing.md, gap: spacing.xs },
  placeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  pinIcon: { fontSize: 18 },
  placeInfo: { flex: 1 },
  placeName: { fontSize: 15, fontWeight: '700', color: colors.text },
  placeAddress: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  mapPinSection: { flex: 1 },
  mapContainer: { flex: 1, position: 'relative' },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  fixedPinOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  markerPin: { fontSize: 36, marginTop: -36 },
  confirmPinBox: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  pinHint: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  confirmPinBtn: {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPinBtnText: { color: colors.primaryText, fontSize: 15, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
