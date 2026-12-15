import {
  KUMASI_CENTER,
  MAX_PACKAGE_WEIGHT_KG,
  normalizePhone,
  type PackageSize,
  PhoneError,
  proposedPriceError,
} from '@orida/shared'
import { useMutation, useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { type ReactNode, useEffect, useRef, useState } from 'react'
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
import { contactsPickerAvailable, pickContactPhone } from '@/lib/contacts'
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
  PriceSkeleton,
  RouteSearch,
  Row,
  Stack,
  Text,
  TextField,
  toast,
} from '@/ui'

type Step = 'pickup' | 'dropoff' | 'price'

const RECENTS_ON_SHEET = 3
const PIN_SETTLE_MS = 1000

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
  const [dropoffConfirmed, setDropoffConfirmed] = useState(false)
  // Place found under the pin on the pickup step, waiting for the user to tap Use.
  const [pinPlace, setPinPlace] = useState<TripPoint | null>(null)
  // True once the map has settled after a drag; cleared when dragging starts again.
  const [pinSettled, setPinSettled] = useState(false)
  const located = useRef(false)
  // Bumped whenever the drop-off is set another way, so a slow pin lookup cannot overwrite it.
  const pinLookup = useRef(0)
  const pinTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (pinTimer.current) clearTimeout(pinTimer.current)
    }
  }, [])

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
    queryFn: () =>
      quoteTrip({
        pickup: { lat: pickup!.lat, lng: pickup!.lng, text: pickup!.text },
        dropoff: { lat: dropoff!.lat, lng: dropoff!.lng, text: dropoff!.text },
        packageSize: size,
      }),
  })

  useEffect(() => {
    if (quote.data) setPrice(quote.data.price.suggested)
  }, [quote.data])

  useEffect(() => {
    if (quote.error) toast.error(errorText(quote.error))
  }, [quote.error])

  const request = useMutation({
    mutationFn: async () => {
      const priceError = proposedPriceError(
        price,
        quote.data?.price,
        pickup != null && dropoff != null,
      )
      if (priceError) throw new Error(priceError)
      if (!quote.data || !pickup || !dropoff || price == null) {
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
        pickup: {
          ...quote.data.pickup,
          ...(pickup.source === 'mapbox' ? { source: 'mapbox' as const } : {}),
        },
        dropoff: {
          ...quote.data.dropoff,
          ...(dropoff.source === 'mapbox' ? { source: 'mapbox' as const } : {}),
        },
        packageSize: size,
        receiverPhone,
        packageNote: packageNote.trim() || null,
        pickupAccuracy: pickup.accuracy,
        proposedPrice: price,
      })
    },
    onSuccess: async (order) => {
      await saveDeliveryCode(order.id, order.deliveryCode)
      // Recents use the coordinates that were actually stored on the order.
      remember(
        recentFrom({
          lat: order.pickup.lat,
          lng: order.pickup.lng,
          text: order.pickup.text,
          accuracy: pickup?.accuracy ?? 'exact',
        }),
      )
      remember(
        recentFrom({
          lat: order.dropoff.lat,
          lng: order.dropoff.lng,
          text: order.dropoff.text,
          accuracy: dropoff?.accuracy ?? 'landmark',
        }),
      )
      reset()
      setDropoffConfirmed(false)
      setPrice(null)
      setPhone('')
      setPackageNote('')
      toast.success('Request sent')
      router.replace({ pathname: '/order/[id]', params: { id: order.id } })
    },
    onError: (cause) => toast.error(errorText(cause)),
  })

  const saved = places.data ?? []
  // The sheet cannot scroll, so only the few most recent places fit. Skip the spot already
  // chosen as pickup so it is not offered again as the drop-off.
  const recentList = recents
    .filter((place) => !(step === 'dropoff' && pickup && sameSpot(place, pickup)))
    .slice(0, RECENTS_ON_SHEET)
  const home = saved.find((place) => place.label.toLowerCase() === 'home')
  const work = saved.find((place) => place.label.toLowerCase() === 'work')

  function clearPinTimer() {
    if (pinTimer.current) {
      clearTimeout(pinTimer.current)
      pinTimer.current = null
    }
  }

  // Cancels a pending or in-flight reverse lookup (e.g. the user started dragging again).
  function cancelPinLookup() {
    clearPinTimer()
    pinLookup.current += 1
    if (step === 'pickup') {
      setPinPlace(null)
      setPinSettled(false)
    }
  }

  function assign(target: TripTarget, point: TripPoint) {
    clearPinTimer()
    pinLookup.current += 1
    setPinPlace(null)
    setPinSettled(false)
    if (target === 'pickup') setPickup(point)
    else setDropoff(point)
  }

  // Moving the pin finds the place under it. On the pickup step the name goes in the
  // search box and waits for Use; on the drop-off step it becomes the drop-off directly.
  // Debounced so brief mid-pan idle pauses do not trigger reverse geocoding. Starting a
  // new drag cancels the wait and any in-flight request.
  function scheduleFollowPin(point: MapPoint) {
    if (step === 'pickup') {
      setPinPlace(null)
      setPinSettled(true)
    }
    pinLookup.current += 1
    clearPinTimer()
    pinTimer.current = setTimeout(() => {
      pinTimer.current = null
      void followPin(point)
    }, PIN_SETTLE_MS)
  }

  async function followPin(point: MapPoint) {
    const lookup = ++pinLookup.current
    try {
      const text = (await reversePlace(point.lat, point.lng)) ?? 'Pinned location'
      if (lookup !== pinLookup.current) return
      const found: TripPoint = { lat: point.lat, lng: point.lng, text, accuracy: 'exact' }
      if (step === 'pickup') setPinPlace(found)
      else setDropoff(found)
    } catch (cause) {
      if (lookup === pinLookup.current) toast.error(errorText(cause))
    }
  }

  function takePinPlace() {
    if (pinPlace) assign('pickup', pinPlace)
  }

  async function chooseCurrent() {
    const point = (await currentPoint().catch(() => null)) ?? center
    // Assign immediately so a slow GPS or reverse lookup never looks like a dead tap.
    // Home / Work / recents already do this; reverse only refines the label.
    assign('pickup', {
      lat: point.lat,
      lng: point.lng,
      text: 'Current location',
      accuracy: 'exact',
    })
    setCenter(point)
    try {
      const text = await reversePlace(point.lat, point.lng)
      if (text) {
        setPickup({ lat: point.lat, lng: point.lng, text, accuracy: 'exact' })
      }
    } catch {
      // Keep the fallback label.
    }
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
              clearPickup()
            }
          : step === 'price'
            ? () => {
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
      onUserMove={step !== 'price' ? scheduleFollowPin : undefined}
      onUserDragStart={step !== 'price' ? cancelPinLookup : undefined}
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
          />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Stack space={8}>
                {step === 'pickup' && (pinSettled || pinPlace) ? (
                  <View style={{ paddingBottom: 8 }}>
                    <Button label="Use" disabled={!pinPlace} onPress={takePinPlace} />
                  </View>
                ) : null}
                {step === 'pickup' ? (
                  <ListRow
                    icon="navigation"
                    label="Current location"
                    onPress={() => void chooseCurrent()}
                  />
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
          </>
        )
      }
      sheetKey={step}
      sheetSnap={step === 'price' ? 'raised' : 'half'}
      sheetSnapToken={step}
      sheetFooter={
        step === 'dropoff' ? (
          <Button label="Next" onPress={() => setDropoffConfirmed(true)} disabled={!dropoff} />
        ) : step === 'price' ? (
          <Button label="Request" onPress={submit} disabled={request.isPending || !quote.data} />
        ) : undefined
      }
      sheetHeader={
        step === 'price' ? (
          <Text variant="title" align="center" style={{ fontWeight: '700' }}>
            Delivery price
          </Text>
        ) : step === 'dropoff' && pickup ? (
          <RouteSearch
            from={pickup.text}
            onPressFrom={clearPickup}
            to={dropoff?.text}
            toPlaceholder="Where to?"
            onPressTo={() => openSearch('dropoff')}
          />
        ) : (
          <SearchButton
            label={pinPlace?.text ?? 'Where from?'}
            onPress={() => openSearch('pickup')}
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
}: {
  price: number | null
  onPrice: (value: number) => void
  phone: string
  onPhone: (value: string) => void
  packageNote: string
  onPackageNote: (value: string) => void
  quote: { price: { min: number; max: number; suggested: number } } | null
  loading: boolean
}) {
  const canPickContact = contactsPickerAvailable()

  async function chooseContact() {
    try {
      const number = await pickContactPhone()
      if (number) onPhone(number)
    } catch {
      // The button is hidden when the module is missing. A later failure leaves the field editable.
    }
  }

  return (
    <Stack space={16}>
      <SoftCard>
        {quote ? (
          <PriceCounter
            value={price ?? quote.price.suggested}
            min={quote.price.min}
            max={quote.price.max}
            suggested={quote.price.suggested}
            onChange={onPrice}
            onSoft
          />
        ) : loading ? (
          <View style={{ alignItems: 'center' }}>
            <PriceSkeleton />
          </View>
        ) : null}
      </SoftCard>
      <WeightNotice />
      <Row space={8}>
        <View style={{ flex: 1 }}>
          <TextField
            value={phone}
            onChangeText={onPhone}
            keyboardType="phone-pad"
            placeholder="Receiver phone"
          />
        </View>
        {canPickContact ? (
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
        ) : null}
      </Row>
      <TextField
        value={packageNote}
        onChangeText={onPackageNote}
        maxLength={500}
        placeholder="Note for the rider (optional)"
      />
    </Stack>
  )
}

function SoftCard({ children }: { children: ReactNode }) {
  return (
    <View style={{ gap: 16, padding: 16, borderRadius: 8, backgroundColor: colors.primarySoft }}>
      {children}
    </View>
  )
}

function WeightNotice() {
  return (
    <SoftCard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <IconDuotone name="package" color={colors.primary} size={24} />
        <View style={{ flex: 1 }}>
          <Text
            variant="body"
            style={{ fontWeight: '600' }}
          >{`Max weight ${MAX_PACKAGE_WEIGHT_KG} kg`}</Text>
          <Text variant="caption" tone="muted">
            Riders cannot take heavier packages
          </Text>
        </View>
      </View>
    </SoftCard>
  )
}
