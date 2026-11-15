import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
  Field,
  SolarIcon,
} from '@orida/ui'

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

  const { colors, space, radius } = useTheme()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceItem[]>([])
  const [searching, setSearching] = useState(false)
  const [centerPin, setCenterPin] = useState({ lat: 6.6885, lng: -1.6244 })

  const searchPlaces = useCallback(
    async (q: string) => {
      if (q.trim().length < 2) {
        setResults([])
        return
      }
      setSearching(true)
      try {
        const res = await (client.v1.places as any).search.get({
          query: { q, limit: 10 },
        })
        if (res.data && Array.isArray(res.data)) {
          setResults(
            res.data.map((p: any) => ({
              id: p.id,
              name: p.name,
              address: p.address || p.formattedAddress || 'Kumasi, Ghana',
              lat: p.location.coordinates[1],
              lng: p.location.coordinates[0],
              landmark: p.landmark,
            })),
          )
        }
      } catch {
        // fallback
      } finally {
        setSearching(false)
      }
    },
    [client],
  )

  const selectPlace = (place: PlaceItem) => {
    const loc = {
      text: `${place.name}, ${place.address}`,
      lat: place.lat,
      lng: place.lng,
      landmark: place.landmark,
    }
    if (field === 'dropoff') {
      setDropoff(loc)
    } else {
      setPickup(loc)
    }
    router.back()
  }

  const confirmCenterPin = () => {
    const loc = {
      text: `Pinned Spot (${centerPin.lat.toFixed(4)}, ${centerPin.lng.toFixed(4)})`,
      lat: centerPin.lat,
      lng: centerPin.lng,
    }
    if (field === 'dropoff') {
      setDropoff(loc)
    } else {
      setPickup(loc)
    }
    router.back()
  }

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={8}>
            <SolarIcon name="close" size={20} color={colors.text} />
          </Pressable>
          <Text variant="heading" color={colors.text}>
            Select {field === 'dropoff' ? 'Drop-off' : 'Pickup'}
          </Text>
        </View>

        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Field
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
              <ActivityIndicator color={colors.brand} />
            </View>
          ) : (
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: space[4], gap: space[2] }}
              renderItem={({ item }) => (
                <Pressable
                  style={[
                    styles.placeItem,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      padding: space[3],
                    },
                  ]}
                  onPress={() => selectPlace(item)}
                >
                  <SolarIcon name="mapPin" size={20} color={colors.brand} />
                  <View style={styles.placeInfo}>
                    <Text variant="headline" color={colors.text}>{item.name}</Text>
                    <Text variant="small" color={colors.textMuted}>{item.address}</Text>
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
                <SolarIcon name="mapPin" size={36} color={colors.brand} />
              </View>
            </View>
            <View style={[styles.confirmPinBox, { borderTopColor: colors.border, padding: space[4], gap: space[3] }]}>
              <Text variant="small" color={colors.textMuted} style={{ textAlign: 'center' }}>
                Drag the map to place the pin directly on the spot.
              </Text>
              <Button
                title="Use Pinned Location"
                variant="primary"
                size="lg"
                onPress={confirmCenterPin}
              />
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  closeBtn: { padding: 4 },
  searchBar: { paddingHorizontal: 16, paddingTop: 8 },
  placeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 12,
  },
  placeInfo: { flex: 1, gap: 2 },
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
  confirmPinBox: {
    borderTopWidth: 1,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
