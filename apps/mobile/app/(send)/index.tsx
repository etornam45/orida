import {
  KUMASI_CENTER,
  MAX_PACKAGE_WEIGHT_KG,
  normalizePhone,
  type PackageSize,
  PhoneError,
} from '@orida/shared'
import { useMutation, useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  createOrder,
  errorText,
  getOrder,
  listOrders,
  listSavedPlaces,
  quoteTrip,
  reversePlace,
  touchSavedPlace,
} from '@/lib/api'
import { pickContactPhone } from '@/lib/contacts'
import { currentPoint } from '@/lib/location'
import { queryKeys } from '@/lib/query'
import { saveDeliveryCode } from '@/lib/session'
import { type RecentPlace, type TripPoint, type TripTarget, useRecents, useTrip } from '@/lib/trip'
import type { SavedPlace } from '@/lib/types'
import { useMe } from '@/lib/use-data'
import {
  Button,
  colors,
  Icon,
  IconDuotone,
  ListRow,
  type MapPoint,
  MapScreen,
  PriceCounter,
  RouteCard,
  Row,
  Stack,
  Text,
  TextField,
} from '@/ui'

type Step = 'pickup' | 'dropoff' | 'price'

const RECENTS_ON_SHEET = 3

function sameSpot(a: { lat: number; lng: number }, b: { lat: number; lng: number }): boolean {
  return Math.abs(a.lat - b.lat) < 0.00005 && Math.abs(a.lng - b.lng) < 0.00005
}

function recentFrom(point: TripPoint): RecentPlace {
  return {
    id: `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`,
    name: point.text,
    area: null,
    lat: point.lat,
    lng: point.lng,
    accuracy: point.accuracy,
  }
}

// Customers no longer pick a package size; every request goes in as the smallest tier.
const size: PackageSize = 'small'

export default function SendHome() {
  const me = useMe()
  const pickup = useTrip((state) => state.pickup)
  const dropoff = useTrip((state) => state.dropoff)
  const setPickup = useTrip((state) => state.setPickup)
  const setDropoff = useTrip((state) => state.setDropoff)
  const setTripCenter = useTrip((state) => state.setCenter)
  const clearPickup = useTrip((state) => state.clearPickup)
  const reset = useTrip((state) => state.reset)
  const places = useQuery({ queryKey: queryKeys.places, queryFn: listSavedPlaces })
  const recents = useRecents((state) => state.places)
  const remember = useRecents((state) => state.remember)
  const latest = useQuery({
    queryKey: ['latest-completed'],
    queryFn: async () => {
      const rows = await listOrders({ scope: 'sent', status: 'completed', limit: 1 })
      const first = rows[0]
      if (!first) return null
      return getOrder(first.id)
    },
  })
  const [center, setCenter] = useState<MapPoint>(KUMASI_CENTER)
  const [price, setPrice] = useState<number | null>(null)
  const [phone, setPhone] = useState('')
  const [packageNote, setPackageNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [dropoffConfirmed, setDropoffConfirmed] = useState(false)
  // Place found under the pin on the pickup step, waiting for the user to tap Use.
  const [pinPlace, setPinPlace] = useState<TripPoint | null>(null)
  const located = useRef(false)
  // Bumped whenever the drop-off is set another way, so a slow pin lookup cannot overwrite it.
  const pinLookup = useRef(0)

  const step: Step = !pickup ? 'pickup' : !dropoff || !dropoffConfirmed ? 'dropoff' : 'price'
  const target: TripTarget = step === 'pickup' ? 'pickup' : 'dropoff'

  useEffect(() => {
    if (located.current || places.isLoading) return
    located.current = true
    void (async () => {
      const point = await currentPoint().catch(() => null)
      if (point) {
        setCenter(point)
        return
      }
      const saved = places.data?.[0]
      if (saved) setCenter({ lat: saved.lat, lng: saved.lng })
    })()
  }, [places.data, places.isLoading])

  useEffect(() => {
    setTripCenter(center)
  }, [center, setTripCenter])

  useEffect(() => {
    if (pickup) setCenter({ lat: pickup.lat, lng: pickup.lng })
  }, [pickup])

  useEffect(() => {
    if (dropoff) setCenter({ lat: dropoff.lat, lng: dropoff.lng })
  }, [dropoff])

  const quote = useQuery({
    queryKey: ['quote', pickup, dropoff, size],
    enabled: step === 'price' && pickup != null && dropoff != null,
    queryFn: () => {
      if (!pickup || !dropoff) throw new Error('Trip')
      return quoteTrip({
        pickup: { lat: pickup.lat, lng: pickup.lng, text: pickup.text },
        dropoff: { lat: dropoff.lat, lng: dropoff.lng, text: dropoff.text },
        packageSize: size,
      })
    },
  })

  useEffect(() => {
    if (quote.data) setPrice(quote.data.price.suggested)
  }, [quote.data])

  const request = useMutation({
    mutationFn: async () => {
      if (!quote.data || !pickup || !dropoff) throw new Error('Quote')
      const proposed = price
      if (proposed == null || proposed < quote.data.price.min || proposed > quote.data.price.max) {
        throw new Error('Price is outside the suggested range')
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
        dropoff: quote.data.dropoff,
        packageSize: size,
        receiverPhone,
        packageNote: packageNote.trim() || null,
        pickupAccuracy: pickup.accuracy,
        proposedPrice: proposed,
      })
    },
    onSuccess: async (order) => {
      await saveDeliveryCode(order.id, order.deliveryCode)
      // Both ends of a sent trip become recent places for next time.
      if (pickup) remember(recentFrom(pickup))
      if (dropoff) remember(recentFrom(dropoff))
      reset()
      setDropoffConfirmed(false)
      setPrice(null)
      setPhone('')
      setPackageNote('')
      router.replace({ pathname: '/order/[id]', params: { id: order.id } })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  const saved = places.data ?? []
  // The sheet cannot scroll, so only the few most recent places fit. Skip the spot already
  // chosen as pickup so it is not offered again as the drop-off.
  const recentList = recents
    .filter((place) => !(step === 'dropoff' && pickup && sameSpot(place, pickup)))
    .slice(0, RECENTS_ON_SHEET)
  const home = saved.find((place) => place.label.toLowerCase() === 'home')
  const work = saved.find((place) => place.label.toLowerCase() === 'work')

  function assign(target: TripTarget, point: TripPoint) {
    setError(null)
    pinLookup.current += 1
    setPinPlace(null)
    if (target === 'pickup') setPickup(point)
    else setDropoff(point)
  }

  // Moving the pin finds the place under it. On the pickup step the name goes in the
  // search box and waits for Use; on the drop-off step it becomes the drop-off directly.
  async function followPin(point: MapPoint) {
    const lookup = ++pinLookup.current
    setError(null)
    if (step === 'pickup') setPinPlace(null)
    try {
      const text = (await reversePlace(point.lat, point.lng)) ?? 'Pinned location'
      if (lookup !== pinLookup.current) return
      const found: TripPoint = { lat: point.lat, lng: point.lng, text, accuracy: 'exact' }
      if (step === 'pickup') setPinPlace(found)
      else setDropoff(found)
    } catch (cause) {
      if (lookup === pinLookup.current) setError(errorText(cause))
    }
  }

  function takePinPlace() {
    if (pinPlace) assign('pickup', pinPlace)
  }

  async function choosePoint(target: TripTarget, point: MapPoint, fallbackText: string) {
    setError(null)
    try {
      const text = (await reversePlace(point.lat, point.lng)) ?? fallbackText
      assign(target, { lat: point.lat, lng: point.lng, text, accuracy: 'exact' })
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  async function chooseCurrent() {
    const point = (await currentPoint().catch(() => null)) ?? center
    await choosePoint('pickup', point, 'Current location')
  }

  function chooseRecent(target: TripTarget, place: RecentPlace) {
    remember(place)
    assign(target, {
      lat: place.lat,
      lng: place.lng,
      text: place.name,
      accuracy: place.accuracy ?? 'landmark',
    })
  }

  function chooseSaved(target: TripTarget, place: SavedPlace) {
    void touchSavedPlace(place.id).catch(() => undefined)
    assign(target, {
      lat: place.lat,
      lng: place.lng,
      text: place.landmark ?? place.addressText,
      accuracy: place.landmark ? 'landmark' : 'exact',
    })
  }

  function openSearch(target: TripTarget) {
    router.push({ pathname: '/search', params: { target } })
  }

  function submit() {
    setError(null)
    if (!me.data?.fullName) {
      router.replace('/(auth)/register')
      return
    }
    request.mutate()
  }

  const pickupMarker = pickup
    ? { id: 'pickup', point: { lat: pickup.lat, lng: pickup.lng }, icon: 'package' as const }
    : null
  const dropoffMarker = dropoff
    ? { id: 'dropoff', point: { lat: dropoff.lat, lng: dropoff.lng }, icon: 'packageOpen' as const }
    : null
  const mapMarkers = [pickupMarker, step === 'price' ? dropoffMarker : null].filter(
    (marker): marker is NonNullable<typeof marker> => marker != null,
  )

  return (
    <MapScreen
      profile={step === 'pickup'}
      onBack={
        step === 'dropoff'
          ? () => {
              setError(null)
              clearPickup()
            }
          : step === 'price'
            ? () => {
                setError(null)
                setDropoffConfirmed(false)
                // The price step frames the whole trip; put the pin back on the drop-off.
                if (dropoff) setCenter(dropoff)
              }
            : undefined
      }
      pin={step !== 'price'}
      pinIcon={step === 'pickup' ? 'package' : 'packageOpen'}
      center={center}
      onCenter={setCenter}
      onUserMove={step !== 'price' ? (point) => void followPin(point) : undefined}
      markers={mapMarkers}
      fit={step === 'price' && pickup && dropoff ? [pickup, dropoff] : undefined}
      sheet={
        step === 'price' && pickup && dropoff ? (
          <PriceSheet
            price={price}
            onPrice={setPrice}
            phone={phone}
            onPhone={setPhone}
            packageNote={packageNote}
            onPackageNote={setPackageNote}
            quote={quote.data ?? null}
            loading={quote.isLoading}
            error={error ?? (quote.error ? errorText(quote.error) : null)}
            pending={request.isPending}
            onRequest={submit}
          />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Stack space={8}>
                {step === 'dropoff' && pickup ? (
                  <RouteCard
                    from={pickup.text}
                    to={dropoff?.text}
                    toPlaceholder="Move the pin or search"
                    onPressFrom={clearPickup}
                    onPressTo={() => openSearch('dropoff')}
                  />
                ) : null}
                {step === 'pickup' ? (
                  <>
                    <View style={{ paddingBottom: 8 }}>
                      <Button label="Use" disabled={!pinPlace} onPress={takePinPlace} />
                    </View>
                    <ListRow
                      icon="navigation"
                      label="Current location"
                      onPress={() => void chooseCurrent()}
                    />
                  </>
                ) : null}
                {home ? (
                  <ListRow icon="home" label="Home" onPress={() => chooseSaved(target, home)} />
                ) : null}
                {work ? (
                  <ListRow
                    icon="briefcase"
                    label="Work"
                    onPress={() => chooseSaved(target, work)}
                  />
                ) : null}
                {recentList.map((place) => (
                  <ListRow
                    key={place.id}
                    icon="clock"
                    label={place.name}
                    value={place.area ?? undefined}
                    onPress={() => chooseRecent(target, place)}
                  />
                ))}
                {step === 'pickup' && latest.data ? (
                  <ListRow
                    icon="route"
                    label={`${latest.data.pickup.text} → ${latest.data.dropoff.text}`}
                    onPress={() => {
                      const order = latest.data
                      if (!order) return
                      router.push({
                        pathname: '/order/new',
                        params: {
                          pickupLat: String(order.pickup.lat),
                          pickupLng: String(order.pickup.lng),
                          pickupText: order.pickup.text,
                          dropoffLat: String(order.dropoff.lat),
                          dropoffLng: String(order.dropoff.lng),
                          dropoffText: order.dropoff.text,
                          packageSize: order.packageSize,
                          proposedPrice: String(order.price.agreed ?? order.price.proposed),
                          pickupAccuracy: order.pickupAccuracy,
                          receiverPhone: order.receiverPhone,
                          packageNote: order.packageNote ?? '',
                          reorder: '1',
                        },
                      })
                    }}
                  />
                ) : null}
              </Stack>
            </View>
            {error ? (
              <Text variant="caption" tone="danger">
                {error}
              </Text>
            ) : null}
            {step === 'dropoff' ? (
              <View style={{ paddingTop: 16 }}>
                <Button
                  label="Next"
                  onPress={() => setDropoffConfirmed(true)}
                  disabled={!dropoff}
                />
              </View>
            ) : null}
          </>
        )
      }
      sheetKey={step}
      sheetHeader={
        step === 'price' ? (
          <Text variant="title">Choose your price</Text>
        ) : (
          <SearchButton
            label={step === 'pickup' ? (pinPlace?.text ?? 'Where from?') : 'Where to?'}
            onPress={() => openSearch(target)}
          />
        )
      }
    />
  )
}

function SearchButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        height: 48,
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingHorizontal: 16,
        backgroundColor: colors.primarySoft,
      }}
    >
      <Icon name="search" color={colors.primary} />
      <Text variant="body" tone="muted">
        {label}
      </Text>
    </Pressable>
  )
}

function PriceSheet({
  price,
  onPrice,
  phone,
  onPhone,
  packageNote,
  onPackageNote,
  quote,
  loading,
  error,
  pending,
  onRequest,
}: {
  price: number | null
  onPrice: (value: number) => void
  phone: string
  onPhone: (value: string) => void
  packageNote: string
  onPackageNote: (value: string) => void
  quote: { price: { min: number; max: number; suggested: number } } | null
  loading: boolean
  error: string | null
  pending: boolean
  onRequest: () => void
}) {
  const [contactError, setContactError] = useState<string | null>(null)

  async function chooseContact() {
    setContactError(null)
    try {
      const number = await pickContactPhone()
      if (number) onPhone(number)
    } catch {
      setContactError("Contacts aren't available in this build. Type the number instead.")
    }
  }

  return (
    <View style={{ flex: 1, gap: 16 }}>
      <View style={{ flex: 1 }}>
        <Stack space={16}>
          {quote ? (
            <PriceCounter
              value={price ?? quote.price.suggested}
              min={quote.price.min}
              max={quote.price.max}
              suggested={quote.price.suggested}
              onChange={onPrice}
            />
          ) : loading ? (
            <Text variant="body" tone="muted">
              Getting prices
            </Text>
          ) : null}
          <WeightNotice />
          <Row space={8}>
            <View style={{ flex: 1 }}>
              <TextField
                value={phone}
                onChangeText={(value) => {
                  setContactError(null)
                  onPhone(value)
                }}
                keyboardType="phone-pad"
                placeholder="Receiver phone"
                error={contactError}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose receiver from contacts"
              onPress={() => void chooseContact()}
              style={{
                width: 48,
                height: 48,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.primarySoft,
              }}
            >
              <IconDuotone name="users" color={colors.primary} size={24} />
            </Pressable>
          </Row>
          <TextField
            value={packageNote}
            onChangeText={onPackageNote}
            maxLength={500}
            placeholder="Note for the rider (optional)"
          />
          {error ? (
            <Text variant="caption" tone="danger">
              {error}
            </Text>
          ) : null}
        </Stack>
      </View>
      <Button label="Request" onPress={onRequest} disabled={pending || !quote} />
    </View>
  )
}

function WeightNotice() {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        padding: 16,
        borderRadius: 8,
        backgroundColor: colors.primarySoft,
      }}
    >
      <IconDuotone name="package" color={colors.primary} size={24} />
      <View style={{ flex: 1 }}>
        <Text variant="body" style={{ fontWeight: '500' }}>
          {`Max weight ${MAX_PACKAGE_WEIGHT_KG} kg`}
        </Text>
        <Text variant="caption" tone="muted">
          Riders cannot take heavier packages
        </Text>
      </View>
    </View>
  )
}
