import { KUMASI_CENTER, PLACES_SEARCH_MIN_CHARS } from '@orida/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable } from 'react-native'
import {
  createSavedPlace,
  errorText,
  listSavedPlaces,
  reversePlace,
  searchMapboxPlaces,
  searchPlaces,
  touchSavedPlace,
} from '@/lib/api'
import { mergePlaceResults } from '@/lib/place-search'
import { queryKeys } from '@/lib/query'
import { type RecentPlace, type TripTarget, useRecents, useTrip } from '@/lib/trip'
import type { PlaceSummary, SavedPlace } from '@/lib/types'
import { Icon, ListRow, RouteSearch, Screen, Stack, Text, TextField } from '@/ui'

export default function SearchModal() {
  const params = useLocalSearchParams<{ target?: string }>()
  const target: TripTarget = params.target === 'dropoff' ? 'dropoff' : 'pickup'
  const client = useQueryClient()
  const center = useTrip((state) => state.center) ?? KUMASI_CENTER
  const pickup = useTrip((state) => state.pickup)
  const setPickup = useTrip((state) => state.setPickup)
  const setDropoff = useTrip((state) => state.setDropoff)
  const recents = useRecents((state) => state.places)
  const remember = useRecents((state) => state.remember)
  const saved = useQuery({ queryKey: queryKeys.places, queryFn: listSavedPlaces })
  const [query, setQuery] = useState('')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [mapboxQuery, setMapboxQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setCatalogQuery(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const timer = setTimeout(() => setMapboxQuery(query.trim()), 400)
    return () => clearTimeout(timer)
  }, [query])

  const catalog = useQuery({
    queryKey: ['place-search', catalogQuery, center.lat, center.lng],
    enabled: catalogQuery.length >= PLACES_SEARCH_MIN_CHARS,
    queryFn: () => searchPlaces(catalogQuery, center.lat, center.lng),
  })

  const mapbox = useQuery({
    queryKey: ['place-geocode', mapboxQuery, center.lat, center.lng],
    enabled: mapboxQuery.length >= PLACES_SEARCH_MIN_CHARS,
    queryFn: () => searchMapboxPlaces(mapboxQuery, center.lat, center.lng),
  })

  const results = useMemo(
    () => mergePlaceResults(catalog.data ?? [], mapbox.data ?? []),
    [catalog.data, mapbox.data],
  )

  const places = saved.data ?? []
  const home = places.find((place) => place.label.toLowerCase() === 'home')
  const work = places.find((place) => place.label.toLowerCase() === 'work')
  const others = places.filter((place) => {
    const label = place.label.toLowerCase()
    return label !== 'home' && label !== 'work'
  })
  const searching = catalogQuery.length >= PLACES_SEARCH_MIN_CHARS

  function commit(point: {
    lat: number
    lng: number
    text: string
    landmark: boolean
    source?: 'mapbox'
  }) {
    const value = {
      lat: point.lat,
      lng: point.lng,
      text: point.text,
      accuracy: point.landmark ? ('landmark' as const) : ('exact' as const),
      ...(point.source === 'mapbox' ? { source: 'mapbox' as const } : {}),
    }
    if (target === 'pickup') setPickup(value)
    else setDropoff(value)
    router.back()
  }

  function pickSaved(place: SavedPlace) {
    void touchSavedPlace(place.id).catch(() => undefined)
    commit({
      lat: place.lat,
      lng: place.lng,
      text: place.landmark ?? place.addressText,
      landmark: Boolean(place.landmark),
    })
  }

  function pickRecent(place: RecentPlace) {
    remember(place)
    commit({ lat: place.lat, lng: place.lng, text: place.name, landmark: true })
  }

  function pickSearchResult(place: PlaceSummary) {
    if (place.source === 'mapbox') {
      commit({
        lat: place.lat,
        lng: place.lng,
        text: place.name,
        landmark: true,
        source: 'mapbox',
      })
      return
    }
    remember({
      id: place.id,
      name: place.name,
      area: place.area,
      lat: place.lat,
      lng: place.lng,
      accuracy: 'landmark',
    })
    commit({ lat: place.lat, lng: place.lng, text: place.name, landmark: true })
  }

  async function addPlace(label: string) {
    setError(null)
    try {
      const address = (await reversePlace(center.lat, center.lng)) ?? 'Pinned location'
      await createSavedPlace({
        label,
        lat: center.lat,
        lng: center.lng,
        addressText: address,
        landmark: null,
      })
      await client.invalidateQueries({ queryKey: queryKeys.places })
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  return (
    <Screen
      modal
      title={target === 'pickup' ? 'Pickup' : 'Drop-off'}
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="x" />
        </Pressable>
      }
    >
      <Stack space={24}>
        {target === 'dropoff' && pickup ? (
          <RouteSearch
            from={pickup.text}
            to={query}
            toPlaceholder="Where to?"
            onChangeTo={setQuery}
            autoFocus
          />
        ) : (
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder="Search places"
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
        )}
        {searching ? (
          <Stack space={8}>
            {results.map((place) => (
              <ListRow
                key={place.id}
                icon="pin"
                label={place.name}
                value={place.area ?? undefined}
                onPress={() => pickSearchResult(place)}
              />
            ))}
            {catalog.isSuccess && mapbox.isFetched && results.length === 0 ? (
              <Text variant="body" tone="muted">
                No places found
              </Text>
            ) : null}
            {catalog.isError ? (
              <Text variant="caption" tone="danger">
                {errorText(catalog.error)}
              </Text>
            ) : null}
          </Stack>
        ) : (
          <>
            <Stack space={8}>
              <Text variant="caption" tone="muted">
                Saved
              </Text>
              <ListRow
                icon="home"
                label="Home"
                value={home ? undefined : 'Add'}
                onPress={() => (home ? pickSaved(home) : void addPlace('Home'))}
              />
              <ListRow
                icon="briefcase"
                label="Work"
                value={work ? undefined : 'Add'}
                onPress={() => (work ? pickSaved(work) : void addPlace('Work'))}
              />
              {others.map((place) => (
                <ListRow
                  key={place.id}
                  icon="pin"
                  label={place.label}
                  value={place.landmark ?? undefined}
                  onPress={() => pickSaved(place)}
                />
              ))}
            </Stack>
            {recents.length > 0 ? (
              <Stack space={8}>
                <Text variant="caption" tone="muted">
                  Recent
                </Text>
                {recents.map((place) => (
                  <ListRow
                    key={place.id}
                    icon="clock"
                    label={place.name}
                    value={place.area ?? undefined}
                    onPress={() => pickRecent(place)}
                  />
                ))}
              </Stack>
            ) : null}
          </>
        )}
        {error ? (
          <Text variant="caption" tone="danger">
            {error}
          </Text>
        ) : null}
      </Stack>
    </Screen>
  )
}
