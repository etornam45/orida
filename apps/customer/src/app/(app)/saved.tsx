import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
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
import { TextField } from '@/components/text-field'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { getCurrentLocation } from '@/lib/location'
import { useTrip } from '@/lib/trip'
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

export default function SavedPlacesScreen() {
  const router = useRouter()
  const { client } = useAuth()
  const trip = useTrip()
  const [places, setPlaces] = useState<SavedPlace[]>([])
  const [loading, setLoading] = useState(true)
  const [label, setLabel] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const result = await client.v1.me['saved-places'].get()
    if (result.data) setPlaces(result.data as SavedPlace[])
    setLoading(false)
  }, [client])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const addCurrentPlace = async () => {
    setError(null)
    const cleanLabel = label.trim()
    if (!cleanLabel) {
      setError('Give this place a name, like Home or Work.')
      return
    }

    setSaving(true)
    try {
      const point = await getCurrentLocation()
      const reverse = await client.v1.places.reverse.get({
        query: { lat: point.lat, lng: point.lng, radiusM: 150 },
      })
      const place = reverse.data?.place
      const addressText = place?.name ?? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`

      const result = await client.v1.me['saved-places'].post({
        label: cleanLabel,
        lat: point.lat,
        lng: point.lng,
        addressText,
      })

      if (!result.data) {
        setError(errorMessage(result, 'Could not save this place.'))
        return
      }

      setLabel('')
      await load()
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : 'Could not get location.')
    } finally {
      setSaving(false)
    }
  }

  const remove = (place: SavedPlace) => {
    Alert.alert('Remove saved place?', place.label, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const result = await client.v1.me['saved-places']({ id: place.id }).delete()
          if (!result.error) {
            setPlaces((current) => current.filter((item) => item.id !== place.id))
          } else {
            setError(errorMessage(result, 'Could not remove this place.'))
          }
        },
      },
    ])
  }

  const useSaved = (place: SavedPlace, field: 'pickup' | 'dropoff') => {
    const point = {
      lat: place.lat,
      lng: place.lng,
      text: `${place.label} · ${place.addressText}`,
    }
    if (field === 'pickup') trip.setPickup(point)
    else trip.setDropoff(point)
    if (router.canGoBack()) router.back()
    else router.replace('/(app)/home')
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
          <Text style={styles.title}>Saved places</Text>
          <View style={styles.spacer} />
        </View>

        <View style={styles.addCard}>
          <Text style={type.label}>Save current location</Text>
          <Text style={styles.addHint}>
            Give the place a short name. We will use your current map position.
          </Text>
          <TextField
            label="Name"
            value={label}
            onChangeText={setLabel}
            placeholder="Home, Work, Mum..."
            maxLength={40}
            returnKeyType="done"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Save this location" onPress={addCurrentPlace} loading={saving} />
        </View>

        <View style={styles.listSection}>
          <Text style={type.label}>Your places</Text>
          {loading ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : places.length === 0 ? (
            <Text style={styles.empty}>No saved places yet.</Text>
          ) : (
            <View style={styles.list}>
              {places.map((place) => (
                <View key={place.id} style={styles.row}>
                  <View style={styles.copy}>
                    <Text style={styles.label}>{place.label}</Text>
                    <Text style={styles.address} numberOfLines={2}>
                      {place.addressText}
                    </Text>
                    {place.landmark ? (
                      <Text style={styles.landmark}>Near {place.landmark}</Text>
                    ) : null}
                    <View style={styles.rowActions}>
                      <Pressable onPress={() => useSaved(place, 'pickup')}>
                        <Text style={styles.use}>Use as pickup</Text>
                      </Pressable>
                      <Pressable onPress={() => useSaved(place, 'dropoff')}>
                        <Text style={styles.use}>Use as dropoff</Text>
                      </Pressable>
                      <Pressable onPress={() => remove(place)}>
                        <Text style={styles.remove}>Remove</Text>
                      </Pressable>
                    </View>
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
  back: { color: colors.primary, fontSize: 14, fontWeight: '700', width: 52 },
  spacer: { width: 52 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  addCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  addHint: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  error: { color: colors.danger, fontSize: 13 },
  listSection: { gap: spacing.md },
  loader: { marginTop: spacing.lg },
  empty: { color: colors.textMuted, fontSize: 14 },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  copy: { gap: 3 },
  label: { fontSize: 16, fontWeight: '700', color: colors.text },
  address: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  landmark: { fontSize: 12, color: colors.textMuted },
  rowActions: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  use: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  remove: { color: colors.danger, fontSize: 13, fontWeight: '600' },
})
