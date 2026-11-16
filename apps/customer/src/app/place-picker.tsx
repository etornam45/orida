import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native'
import { useAuth } from '@/lib/auth'
import { useDraftOrderStore } from '@/lib/draft-store'
import {
  Screen,
  useTheme,
  Text,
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

const DEFAULT_SUGGESTED = [
  { id: '1', title: 'Celestial St', subtitle: 'Kumasi', isSaved: false },
  { id: '2', title: 'Kumasi - Ejisu Rd', subtitle: 'Tafo', isSaved: false },
  { id: '3', title: 'Ayeduase Rd DZ2', subtitle: 'KNUST Area', isSaved: false },
  { id: '4', title: 'Kejetia Central Market', subtitle: 'Adum, Kumasi', isSaved: true },
  { id: '5', title: 'KNUST Main Gate', subtitle: 'Kumasi', isSaved: true },
]

export default function PlacePickerModal() {
  const router = useRouter()
  const { field } = useLocalSearchParams<{ field?: 'pickup' | 'dropoff' }>()
  const { client } = useAuth()
  const pickup = useDraftOrderStore((s) => s.pickup)
  const dropoff = useDraftOrderStore((s) => s.dropoff)
  const setPickup = useDraftOrderStore((s) => s.setPickup)
  const setDropoff = useDraftOrderStore((s) => s.setDropoff)

  const { colors, space, radius } = useTheme()

  const [activeTab, setActiveTab] = useState<'suggested' | 'saved'>('suggested')
  const [activeInput, setActiveInput] = useState<'pickup' | 'dropoff'>(field || 'dropoff')
  const [pickupText, setPickupText] = useState(pickup?.text || 'Kumasi (KNUST)')
  const [dropoffText, setDropoffText] = useState(dropoff?.text || '')

  const [results, setResults] = useState<PlaceItem[]>([])
  const [searching, setSearching] = useState(false)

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

  const handleSelect = (name: string, address: string, lat = 6.6745, lng = -1.5716) => {
    const loc = {
      text: `${name}, ${address}`,
      lat,
      lng,
    }

    if (activeInput === 'pickup') {
      setPickup(loc)
      setPickupText(loc.text)
      setActiveInput('dropoff')
    } else {
      setDropoff(loc)
      setDropoffText(loc.text)
      router.back()
    }
  }

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header: Enter your route + Close Icon */}
        <View style={styles.header}>
          <Text variant="title" color={colors.text} style={{ fontSize: 20 }}>
            Enter your route
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.closeCircle, { backgroundColor: colors.surfaceMuted }]}
            hitSlop={8}
          >
            <SolarIcon name="close" size={18} color={colors.text} />
          </Pressable>
        </View>

        {/* Dual Input Card (inDrive style) */}
        <View style={styles.inputsContainer}>
          {/* FROM field */}
          <Pressable
            style={[
              styles.inputRow,
              {
                backgroundColor: colors.surfaceMuted,
                borderRadius: radius.md,
                borderColor: activeInput === 'pickup' ? colors.text : 'transparent',
                borderWidth: activeInput === 'pickup' ? 1.5 : 1,
              },
            ]}
            onPress={() => setActiveInput('pickup')}
          >
            <SolarIcon name="search" size={18} color={colors.text} />
            <View style={styles.inputTextWrapper}>
              <Text variant="caption" color={colors.textMuted} style={{ fontSize: 11 }}>
                From
              </Text>
              <TextInput
                value={pickupText}
                onChangeText={(t) => {
                  setPickupText(t)
                  void searchPlaces(t)
                }}
                onFocus={() => setActiveInput('pickup')}
                placeholder="Pickup address"
                placeholderTextColor={colors.textMuted}
                style={[styles.textInput, { color: colors.text }]}
              />
            </View>
            {pickupText.length > 0 && activeInput === 'pickup' && (
              <Pressable onPress={() => setPickupText('')} style={{ padding: 4 }}>
                <SolarIcon name="close" size={16} color={colors.textMuted} />
              </Pressable>
            )}
            <Pressable
              style={[styles.mapShortcut, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
              onPress={() => {}}
            >
              <SolarIcon name="mapPin" size={16} color={colors.brand} />
            </Pressable>
          </Pressable>

          {/* TO field */}
          <Pressable
            style={[
              styles.inputRow,
              {
                backgroundColor: colors.surfaceMuted,
                borderRadius: radius.md,
                borderColor: activeInput === 'dropoff' ? colors.text : 'transparent',
                borderWidth: activeInput === 'dropoff' ? 1.5 : 1,
              },
            ]}
            onPress={() => setActiveInput('dropoff')}
          >
            <SolarIcon name="flag" size={18} color={colors.text} />
            <View style={styles.inputTextWrapper}>
              <Text variant="caption" color={colors.textMuted} style={{ fontSize: 11 }}>
                To
              </Text>
              <TextInput
                value={dropoffText}
                onChangeText={(t) => {
                  setDropoffText(t)
                  void searchPlaces(t)
                }}
                onFocus={() => setActiveInput('dropoff')}
                placeholder="Destination in Kumasi"
                placeholderTextColor={colors.textMuted}
                style={[styles.textInput, { color: colors.text }]}
                autoFocus={field !== 'pickup'}
              />
            </View>
            {dropoffText.length > 0 && activeInput === 'dropoff' && (
              <Pressable onPress={() => setDropoffText('')} style={{ padding: 4 }}>
                <SolarIcon name="close" size={16} color={colors.textMuted} />
              </Pressable>
            )}
          </Pressable>
        </View>

        {/* Filter Pills: Suggested | Saved */}
        <View style={styles.pillsRow}>
          <Pressable
            style={[
              styles.filterPill,
              {
                backgroundColor: activeTab === 'suggested' ? colors.text : colors.surfaceMuted,
                borderRadius: radius.full,
              },
            ]}
            onPress={() => setActiveTab('suggested')}
          >
            <Text
              variant="headline"
              color={activeTab === 'suggested' ? colors.textInverse : colors.text}
              style={{ fontSize: 14 }}
            >
              Suggested
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.filterPill,
              {
                backgroundColor: activeTab === 'saved' ? colors.text : colors.surfaceMuted,
                borderRadius: radius.full,
              },
            ]}
            onPress={() => setActiveTab('saved')}
          >
            <Text
              variant="headline"
              color={activeTab === 'saved' ? colors.textInverse : colors.text}
              style={{ fontSize: 14 }}
            >
              Saved
            </Text>
          </Pressable>
        </View>

        {/* Results or Suggested List */}
        {searching ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brand} />
          </View>
        ) : results.length > 0 ? (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.locationRow, { borderBottomColor: colors.border }]}
                onPress={() => handleSelect(item.name, item.address, item.lat, item.lng)}
              >
                <SolarIcon name="mapPin" size={18} color={colors.textMuted} />
                <View style={styles.locationInfo}>
                  <Text variant="headline" color={colors.text} style={{ fontSize: 15 }}>
                    {item.name}
                  </Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {item.address}
                  </Text>
                </View>
                <Pressable hitSlop={8} style={{ padding: 4 }}>
                  <SolarIcon name="bookmark" size={18} color={colors.textMuted} />
                </Pressable>
              </Pressable>
            )}
          />
        ) : (
          <FlatList
            data={
              activeTab === 'saved'
                ? DEFAULT_SUGGESTED.filter((s) => s.isSaved)
                : DEFAULT_SUGGESTED
            }
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.locationRow, { borderBottomColor: colors.border }]}
                onPress={() => handleSelect(item.title, item.subtitle)}
              >
                <SolarIcon name="clock" size={18} color={colors.textMuted} />
                <View style={styles.locationInfo}>
                  <Text variant="headline" color={colors.text} style={{ fontSize: 15 }}>
                    {item.title}
                  </Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {item.subtitle}
                  </Text>
                </View>
                <Pressable hitSlop={8} style={{ padding: 4 }}>
                  <SolarIcon
                    name="bookmark"
                    size={18}
                    color={item.isSaved ? colors.brand : colors.textMuted}
                    active={item.isSaved}
                  />
                </Pressable>
              </Pressable>
            )}
          />
        )}
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputsContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 12,
  },
  inputTextWrapper: {
    flex: 1,
    gap: 1,
  },
  textInput: {
    fontSize: 15,
    fontWeight: '600',
    padding: 0,
    margin: 0,
  },
  mapShortcut: {
    padding: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  listContainer: {
    paddingHorizontal: 16,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  locationInfo: {
    flex: 1,
    gap: 2,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
