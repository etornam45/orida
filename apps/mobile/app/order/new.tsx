import {
  KUMASI_CENTER,
  normalizePhone,
  PACKAGE_SIZES,
  type PackageSize,
  PhoneError,
  PLACES_SEARCH_MIN_CHARS,
  proposedPriceError,
} from '@orida/shared'
import { useMutation, useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView } from 'react-native'
import { createOrder, errorText, quoteTrip, searchMapboxPlaces, searchPlaces } from '@/lib/api'
import { formatGhsInput, parseGhs } from '@/lib/format'
import { mergePlaceResults } from '@/lib/place-search'
import { saveDeliveryCode } from '@/lib/session'
import type { PlaceSummary } from '@/lib/types'
import { Button, ListRow, type MapPoint, MapScreen, Price, Stack, Text, TextField } from '@/ui'

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '')
}

function point(lat: string, lng: string, fallback: MapPoint): MapPoint {
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return fallback
  return { lat: latitude, lng: longitude }
}

export default function NewOrder() {
  const params = useLocalSearchParams<{
    pickupLat?: string
    pickupLng?: string
    pickupText?: string
    dropoffLat?: string
    dropoffLng?: string
    dropoffText?: string
    packageSize?: string
    proposedPrice?: string
    pickupAccuracy?: string
    receiverPhone?: string
    packageNote?: string
    reorder?: string
  }>()
  const pickup = point(one(params.pickupLat), one(params.pickupLng), KUMASI_CENTER)
  const pickupText = one(params.pickupText) || 'Pinned location'
  const initialDropoff = point(one(params.dropoffLat), one(params.dropoffLng), pickup)
  const [center, setCenter] = useState<MapPoint>(one(params.dropoffLat) ? initialDropoff : pickup)
  const [landmark, setLandmark] = useState(one(params.dropoffText))
  const [query, setQuery] = useState('')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [mapboxQuery, setMapboxQuery] = useState('')
  const [dropoffSource, setDropoffSource] = useState<'mapbox' | undefined>()
  const [size, setSize] = useState<PackageSize>(
    isSize(one(params.packageSize)) ? (one(params.packageSize) as PackageSize) : 'small',
  )
  const [step, setStep] = useState<'dropoff' | 'price'>(
    one(params.reorder) === '1' ? 'price' : 'dropoff',
  )
  const [price, setPrice] = useState('')
  const [phone, setPhone] = useState(one(params.receiverPhone))
  const [packageNote, setPackageNote] = useState(one(params.packageNote))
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
    queryKey: ['place-search', 'dropoff', catalogQuery, center.lat, center.lng],
    enabled: catalogQuery.length >= PLACES_SEARCH_MIN_CHARS && step === 'dropoff',
    queryFn: () => searchPlaces(catalogQuery, center.lat, center.lng),
  })

  const mapbox = useQuery({
    queryKey: ['place-geocode', 'dropoff', mapboxQuery, center.lat, center.lng],
    enabled: mapboxQuery.length >= PLACES_SEARCH_MIN_CHARS && step === 'dropoff',
    queryFn: () => searchMapboxPlaces(mapboxQuery, center.lat, center.lng),
  })

  const results = useMemo(
    () => mergePlaceResults(catalog.data ?? [], mapbox.data ?? []),
    [catalog.data, mapbox.data],
  )

  const quote = useQuery({
    queryKey: ['quote', pickup, center, landmark, size, step],
    enabled: step === 'price',
    queryFn: () =>
      quoteTrip({
        pickup: { ...pickup, text: pickupText },
        dropoff: { ...center, text: landmark.trim() || 'Pinned location' },
        packageSize: size,
      }),
  })

  useEffect(() => {
    if (!quote.data || price) return
    const seeded = Number(one(params.proposedPrice))
    const next =
      Number.isSafeInteger(seeded) &&
      seeded >= quote.data.price.min &&
      seeded <= quote.data.price.max
        ? seeded
        : quote.data.price.suggested
    setPrice(formatGhsInput(next))
  }, [params.proposedPrice, price, quote.data])

  const create = useMutation({
    mutationFn: async () => {
      const proposed = parseGhs(price)
      const priceError = proposedPriceError(proposed, quote.data?.price, true)
      if (priceError) throw new Error(priceError)
      if (!quote.data || proposed == null) {
        throw new Error('Get a price quote before placing the order.')
      }
      let receiverPhone = ''
      try {
        receiverPhone = normalizePhone(phone)
      } catch (cause) {
        if (cause instanceof PhoneError) throw new Error(cause.message)
        throw cause
      }
      return createOrder({
        pickup: quote.data.pickup,
        dropoff: {
          ...quote.data.dropoff,
          text: landmark.trim() || quote.data.dropoff.text,
          ...(dropoffSource === 'mapbox' ? { source: 'mapbox' as const } : {}),
        },
        packageSize: size,
        receiverPhone,
        packageNote: packageNote.trim() || null,
        pickupAccuracy: one(params.pickupAccuracy) === 'landmark' ? 'landmark' : 'exact',
        proposedPrice: proposed,
      })
    },
    onSuccess: async (order) => {
      await saveDeliveryCode(order.id, order.deliveryCode)
      router.replace({ pathname: '/order/[id]', params: { id: order.id } })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  function choosePlace(place: PlaceSummary) {
    setCenter({ lat: place.lat, lng: place.lng })
    setLandmark(place.name)
    setDropoffSource(place.source === 'mapbox' ? 'mapbox' : undefined)
    setQuery('')
  }

  if (step === 'price') {
    return (
      <MapScreen
        title="Price"
        back
        center={center}
        pin
        pinIcon="packageOpen"
        sheet={
          <Stack space={24}>
            {quote.data ? <Price pesewas={quote.data.price.suggested} display /> : null}
            {quote.data ? (
              <Text variant="caption" tone="muted">
                {`${formatGhsInput(quote.data.price.min)} – ${formatGhsInput(quote.data.price.max)}`}
              </Text>
            ) : null}
            <TextField
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              placeholder="Price"
            />
            <TextField
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="Receiver phone"
            />
            <TextField
              value={packageNote}
              onChangeText={setPackageNote}
              maxLength={500}
              placeholder="Note for the rider (optional)"
            />
            {error || quote.error ? (
              <Text variant="caption" tone="danger">
                {error ?? errorText(quote.error)}
              </Text>
            ) : null}
            <Button
              label="Send"
              onPress={() => create.mutate()}
              disabled={create.isPending || !quote.data}
            />
          </Stack>
        }
      />
    )
  }

  return (
    <MapScreen
      title="Dropoff"
      back
      pin
      pinIcon="packageOpen"
      center={center}
      onCenter={setCenter}
      onUserMove={() => setDropoffSource(undefined)}
      sheet={
        <Stack space={24}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            style={{ maxHeight: 280 }}
          >
            <Stack space={16}>
              <TextField value={query} onChangeText={setQuery} placeholder="Place" />
              {results.map((place) => (
                <ListRow
                  key={place.id}
                  icon="pin"
                  label={place.name}
                  value={place.area ?? undefined}
                  selected={near(center, place)}
                  onPress={() => choosePlace(place)}
                />
              ))}
              <TextField value={landmark} onChangeText={setLandmark} placeholder="Landmark" />
              {PACKAGE_SIZES.map((option) => (
                <ListRow
                  key={option}
                  icon={size === option ? 'check' : 'package'}
                  label={option}
                  selected={size === option}
                  onPress={() => setSize(option)}
                />
              ))}
              {error ? (
                <Text variant="caption" tone="danger">
                  {error}
                </Text>
              ) : null}
            </Stack>
          </ScrollView>
          <Button
            label="Quote"
            onPress={() => {
              setError(null)
              setStep('price')
            }}
          />
        </Stack>
      }
    />
  )
}

function isSize(value: string): value is PackageSize {
  return value === 'small' || value === 'medium' || value === 'large'
}

function near(center: MapPoint, place: { lat: number; lng: number }): boolean {
  return Math.abs(center.lat - place.lat) < 0.0002 && Math.abs(center.lng - place.lng) < 0.0002
}
