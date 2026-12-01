import { formatGhs, KUMASI_CENTER } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { acceptOffer, counterOffer, errorText, getOrder, listOffers, raisePrice } from '@/lib/api'
import { statusLabel } from '@/lib/format'
import { queryKeys } from '@/lib/query'
import { useTrip } from '@/lib/trip'
import type { Offer, OrderDetail } from '@/lib/types'
import {
  Button,
  Countdown,
  colors,
  controlHeight,
  EndedState,
  Icon,
  LoadError,
  MapScreen,
  OfferCard,
  Price,
  PriceCounter,
  RouteCard,
  Stack,
  StatusLabel,
  Text,
} from '@/ui'
import { PRICE_STEP_PESEWAS } from '@/ui/price-counter'

function offerCountLabel(count: number): string {
  if (count === 0) return 'Finding riders'
  return `${count} ${count === 1 ? 'offer' : 'offers'}`
}

// Cheapest first, then closest.
function byValue(a: Offer, b: Offer): number {
  return a.price - b.price || (a.etaMinutes ?? Infinity) - (b.etaMinutes ?? Infinity)
}

export default function SearchingOrder() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const client = useQueryClient()
  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    enabled: Boolean(orderId),
    queryFn: () => getOrder(orderId),
    refetchInterval: 5_000,
  })
  const offers = useQuery({
    queryKey: queryKeys.offers(orderId),
    enabled: Boolean(orderId),
    queryFn: () => listOffers(orderId),
    refetchInterval: 5_000,
  })
  const open = (offers.data ?? []).filter((item) => item.status === 'pending')
  // Rider offers wait for the customer; the customer's own counters wait for the rider.
  const pending = open.filter((item) => item.proposedBy === 'rider').sort(byValue)
  const counters = open.filter((item) => item.proposedBy === 'customer')
  const [selected, setSelected] = useState<string | null>(null)
  const [counter, setCounter] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [center, setCenter] = useState(order.data?.pickup ?? KUMASI_CENTER)
  // The offer being countered. Falls away on its own if the rider withdraws or it expires.
  const countering = pending.find((item) => item.id === selected)

  const status = order.data?.status
  const searching = status === 'searching'

  useEffect(() => {
    if (order.data) setCenter(order.data.pickup)
  }, [order.data])

  useEffect(() => {
    if (status === 'confirmed' || status === 'in_transit' || status === 'delivered') {
      router.replace({ pathname: '/order/[id]/track', params: { id: orderId } })
    }
  }, [status, orderId])

  const accept = useMutation({
    mutationFn: (offerId: string) => acceptOffer(orderId, offerId),
    onSuccess: () => router.replace({ pathname: '/order/[id]/track', params: { id: orderId } }),
    onError: (cause) => setError(errorText(cause)),
  })
  const counterMutation = useMutation({
    mutationFn: (offer: Offer) => counterOffer(orderId, offer.id, counter),
    onSuccess: async () => {
      setSelected(null)
      await client.invalidateQueries({ queryKey: queryKeys.offers(orderId) })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  // The new asking price while the raise panel is open, otherwise null.
  const [raising, setRaising] = useState<number | null>(null)
  const raise = useMutation({
    mutationFn: (price: number) => raisePrice(orderId, price),
    onSuccess: async () => {
      setRaising(null)
      await client.invalidateQueries({ queryKey: queryKeys.order(orderId) })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  function startCounter(offer: Offer) {
    setError(null)
    setRaising(null)
    setCounter(offer.price)
    setSelected(offer.id)
  }

  function startRaise(current: number) {
    setError(null)
    setSelected(null)
    setRaising(Math.min(current + PRICE_STEP_PESEWAS, order.data?.price.max ?? current))
  }

  // Searching gets room for the animation; as offers come in the sheet drops to its
  // handle row so the cards have the map. Countering reopens it for the price counter.
  const snap = countering || raising != null ? 'half' : pending.length > 0 ? 'peek' : 'half'
  const snapToken = `${pending.length}:${countering?.id ?? ''}:${raising != null}`

  const markers = order.data
    ? [
        { id: 'pickup', point: order.data.pickup, icon: 'package' as const },
        { id: 'dropoff', point: order.data.dropoff, icon: 'packageOpen' as const },
      ]
    : []

  // Expired and cancelled orders keep the map and swap the sheet for a recap.
  const ended = order.data && (status === 'expired' || status === 'cancelled') ? order.data : null
  const expired = status === 'expired'

  // Loads the same route into the home flow, so a retry is one tap from Next.
  function tryAgain(detail: OrderDetail) {
    const trip = useTrip.getState()
    trip.setPickup({
      lat: detail.pickup.lat,
      lng: detail.pickup.lng,
      text: detail.pickup.text,
      accuracy: detail.pickupAccuracy === 'exact' ? 'exact' : 'landmark',
    })
    trip.setDropoff({
      lat: detail.dropoff.lat,
      lng: detail.dropoff.lng,
      text: detail.dropoff.text,
      accuracy: 'exact',
    })
    router.replace('/(send)')
  }

  return (
    <MapScreen
      title={ended ? (expired ? 'Request expired' : 'Request cancelled') : 'Offers'}
      back
      center={center}
      markers={markers}
      pulse={searching}
      fit={order.data ? [order.data.pickup, order.data.dropoff] : undefined}
      sheetKey={ended ? 'ended' : 'offers'}
      sheetSnap={snap}
      sheetSnapToken={snapToken}
      overlay={
        searching && pending.length > 0
          ? pending.map((item) => (
              <OfferCard
                key={item.id}
                name={item.rider.fullName ?? 'Rider'}
                etaMinutes={item.etaMinutes}
                price={item.price}
                accepting={accept.isPending && accept.variables === item.id}
                disabled={accept.isPending || counterMutation.isPending}
                onAccept={() => {
                  setError(null)
                  accept.mutate(item.id)
                }}
                onCounter={() => startCounter(item)}
              />
            ))
          : null
      }
      sheetHeader={
        ended ? undefined : (
          <View
            style={{
              height: controlHeight,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text variant="title">{searching ? offerCountLabel(pending.length) : 'Order'}</Text>
            {order.data && searching ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 6,
                  backgroundColor: colors.primarySoft,
                }}
              >
                <Icon name="clock" size={16} color={colors.primary} />
                <Countdown until={order.data.searchExpiresAt} variant="caption" tone="primary" />
              </View>
            ) : null}
          </View>
        )
      }
      sheet={
        order.isError && !order.data ? (
          <LoadError label="Couldn't load this order" onRetry={() => void order.refetch()} />
        ) : ended ? (
          <Stack space={16}>
            <EndedState
              compact
              icon={expired ? 'clock' : 'x'}
              title={expired ? 'No rider found' : 'Request cancelled'}
              subtitle={
                expired
                  ? 'Nobody took your request in time. You can try again.'
                  : 'This request was cancelled. You can send it again any time.'
              }
            />
            <RouteCard from={ended.pickup.text} to={ended.dropoff.text} />
            <Stack space={8}>
              <Button label="Try again" onPress={() => tryAgain(ended)} />
              <Button label="Back home" variant="quiet" onPress={() => router.replace('/(send)')} />
            </Stack>
          </Stack>
        ) : (
          <View style={{ flex: 1 }}>
            <Stack space={16}>
              {countering ? (
                <>
                  <Text variant="body" tone="muted" align="center">
                    {`Counter ${countering.rider.fullName ?? 'the rider'}`}
                  </Text>
                  <PriceCounter
                    value={counter}
                    min={order.data?.price.min ?? 0}
                    max={order.data?.price.max ?? Math.max(counter, countering.price)}
                    suggested={countering.price}
                    resetLabel="Back to their offer"
                    onChange={setCounter}
                  />
                  <Button
                    label="Send counter"
                    disabled={counterMutation.isPending || counter === countering.price}
                    onPress={() => counterMutation.mutate(countering)}
                  />
                  <Button
                    label="Back to offers"
                    variant="quiet"
                    onPress={() => setSelected(null)}
                  />
                </>
              ) : raising != null && order.data ? (
                <>
                  <Text variant="body" tone="muted" align="center">
                    Raise your price to attract riders
                  </Text>
                  <PriceCounter
                    value={raising}
                    min={Math.min(
                      order.data.price.proposed + PRICE_STEP_PESEWAS,
                      order.data.price.max,
                    )}
                    max={order.data.price.max}
                    suggested={Math.min(
                      order.data.price.proposed + PRICE_STEP_PESEWAS,
                      order.data.price.max,
                    )}
                    resetLabel="Smallest raise"
                    onChange={setRaising}
                  />
                  <Button
                    label="Raise price"
                    disabled={raise.isPending || raising <= order.data.price.proposed}
                    onPress={() => {
                      setError(null)
                      raise.mutate(raising)
                    }}
                  />
                  <Button label="Keep my price" variant="quiet" onPress={() => setRaising(null)} />
                  {error ? (
                    <Text variant="caption" tone="danger">
                      {error}
                    </Text>
                  ) : null}
                </>
              ) : (
                <>
                  {order.data && !searching ? (
                    <StatusLabel icon="clock" label={statusLabel(order.data.status)} />
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: colors.primarySoft,
                        }}
                      >
                        {pending.length === 0 ? (
                          <ActivityIndicator color={colors.primary} />
                        ) : (
                          <Icon name="bike" color={colors.primary} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text variant="body" style={{ fontWeight: '500' }}>
                          {pending.length > 0
                            ? 'Riders are responding'
                            : counters.length > 0
                              ? 'Counter sent'
                              : 'Looking for riders nearby'}
                        </Text>
                        <Text variant="caption" tone="muted">
                          {pending.length > 0
                            ? 'Accept an offer, or counter with your own price.'
                            : counters.length > 0
                              ? `Waiting for the rider to answer ${formatGhs(counters[0]?.price ?? 0)}.`
                              : 'Offers appear here as riders respond.'}
                        </Text>
                      </View>
                    </View>
                  )}
                  {searching && order.data ? (
                    <RouteCard from={order.data.pickup.text} to={order.data.dropoff.text} />
                  ) : null}
                  {error ? (
                    <Text variant="caption" tone="danger">
                      {error}
                    </Text>
                  ) : null}
                  {searching && order.data ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View>
                        <Text variant="caption" tone="muted">
                          Your price
                        </Text>
                        <Price pesewas={order.data.price.proposed} />
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {order.data.price.proposed < order.data.price.max ? (
                          <Button
                            label="Raise price"
                            variant="secondary"
                            small
                            onPress={() => startRaise(order.data?.price.proposed ?? 0)}
                          />
                        ) : null}
                        <Button
                          label="Cancel request"
                          variant="quiet"
                          tone="danger"
                          small
                          onPress={() =>
                            router.push({ pathname: '/order/[id]/cancel', params: { id: orderId } })
                          }
                        />
                      </View>
                    </View>
                  ) : (
                    <Button
                      label="Back"
                      variant="quiet"
                      onPress={() => router.replace('/(send)')}
                    />
                  )}
                </>
              )}
              {countering && error ? (
                <Text variant="caption" tone="danger">
                  {error}
                </Text>
              ) : null}
            </Stack>
          </View>
        )
      }
    />
  )
}
