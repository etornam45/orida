import { feeForDistance, formatGhs } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable } from 'react-native'
import {
  ApiCallError,
  acceptFixed,
  acceptOffer,
  createOffer,
  errorText,
  fetchWallet,
  listOrders,
  listRequests,
  rejectOffer,
  setPresence,
  withdrawOffer,
} from '@/lib/api'
import { firstName, formatDistance } from '@/lib/format'
import { useLocationDenied } from '@/lib/live'
import { currentPoint } from '@/lib/location'
import { queryKeys } from '@/lib/query'
import type { AvailableOrder } from '@/lib/types'
import { useMe } from '@/lib/use-data'
import {
  ActiveJobCard,
  Avatar,
  Button,
  EmptyState,
  ModeSwitch,
  Price,
  portraitUri,
  RequestCard,
  Screen,
  Stack,
  Text,
} from '@/ui'

// Riders are not asked when they will arrive: it is worked out from how far the pickup is,
// at roughly 18 km/h through city traffic.
const METRES_PER_MINUTE = 300

function etaFor(order: AvailableOrder): number {
  return Math.min(180, Math.max(1, Math.round(order.pickupDistanceM / METRES_PER_MINUTE)))
}

export default function RideHome() {
  const me = useMe()
  const locationDenied = useLocationDenied((state) => state.denied)
  const client = useQueryClient()
  const wallet = useQuery({ queryKey: queryKeys.wallet, queryFn: fetchWallet })
  const requests = useQuery({
    queryKey: queryKeys.requests,
    queryFn: async () => {
      const point = await currentPoint()
      return listRequests(point?.lat, point?.lng)
    },
    refetchInterval: me.data?.rider?.isOnline ? 10_000 : false,
  })
  const jobs = useQuery({
    queryKey: queryKeys.orders('jobs'),
    queryFn: () => listOrders({ scope: 'jobs', limit: 30 }),
    refetchInterval: 15_000,
  })
  const activeJob = jobs.data?.find(
    (job) => job.status === 'confirmed' || job.status === 'in_transit',
  )
  // The request whose offer panel is open, plus the price being drafted.
  const [offering, setOffering] = useState<string | null>(null)
  const [offerPrice, setOfferPrice] = useState(0)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Closest pickup first.
  const sorted = [...(requests.data ?? [])].sort((a, b) => a.pickupDistanceM - b.pickupDistanceM)
  const online = Boolean(me.data?.rider?.isOnline)
  const cannotCover =
    blocked ||
    (wallet.data != null && wallet.data.available < wallet.data.minOnlineAvailable) ||
    wallet.data?.status === 'restricted' ||
    wallet.data?.status === 'blocked'

  const presence = useMutation({
    mutationFn: async (online: boolean) => {
      const point = await currentPoint()
      return setPresence({ online, lat: point?.lat, lng: point?.lng })
    },
    onSuccess: async () => {
      setBlocked(false)
      await client.invalidateQueries({ queryKey: queryKeys.me })
    },
    onError: (cause) => {
      if (cause instanceof ApiCallError && cause.code === 'CUSTOMER_ORDER_ACTIVE') {
        setBlocked(false)
        setError(errorText(cause))
        return
      }
      if (
        cause instanceof ApiCallError &&
        (cause.code === 'INSUFFICIENT_BALANCE' || cause.status === 402)
      ) {
        setBlocked(true)
      }
      setError(errorText(cause))
    },
  })

  const accept = useMutation({
    // Accepting takes the asking price as it is. When the customer has not allowed instant
    // accepts, that becomes an offer at the asking price for them to confirm.
    mutationFn: async (order: AvailableOrder) => {
      try {
        await acceptFixed(order.id)
        return 'accepted' as const
      } catch (cause) {
        if (!(cause instanceof ApiCallError && cause.code === 'OFFER_REQUIRED')) throw cause
        await createOffer(order.id, { price: order.price.proposed, etaMinutes: etaFor(order) })
        return 'offered' as const
      }
    },
    onSuccess: async (result, order) => {
      if (result === 'offered') {
        await client.invalidateQueries({ queryKey: queryKeys.requests })
        return
      }
      await client.invalidateQueries({ queryKey: queryKeys.orders('jobs') })
      router.push({ pathname: '/job/[id]', params: { id: order.id } })
    },
    onError: (cause) => setError(errorText(cause)),
  })
  // The customer countered the rider's offer: take their price, or turn it down.
  const answerCounter = useMutation({
    mutationFn: async ({ order, take }: { order: AvailableOrder; take: boolean }) => {
      if (!order.counter) return take
      if (take) await acceptOffer(order.id, order.counter.offerId)
      else await rejectOffer(order.id, order.counter.offerId)
      return take
    },
    onSuccess: async (took, { order }) => {
      await client.invalidateQueries({ queryKey: queryKeys.requests })
      if (!took) return
      await client.invalidateQueries({ queryKey: queryKeys.orders('jobs') })
      router.push({ pathname: '/job/[id]', params: { id: order.id } })
    },
    onError: (cause) => setError(errorText(cause)),
  })
  // The rider changes their mind about an offer the customer has not answered yet.
  const withdraw = useMutation({
    mutationFn: async (order: AvailableOrder) => {
      if (order.pendingOfferId) await withdrawOffer(order.id, order.pendingOfferId)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.requests }),
    onError: (cause) => setError(errorText(cause)),
  })
  const offer = useMutation({
    mutationFn: (order: AvailableOrder) =>
      createOffer(order.id, { price: offerPrice, etaMinutes: etaFor(order) }),
    onSuccess: async () => {
      setOffering(null)
      await client.invalidateQueries({ queryKey: queryKeys.requests })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  function startOffer(order: AvailableOrder) {
    setError(null)
    setOfferPrice(order.price.proposed)
    setOffering(order.id)
  }

  return (
    <Screen
      title={firstName(me.data?.fullName)}
      tab
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profile"
          onPress={() => router.push('/(send)/profile')}
        >
          <Avatar name={me.data?.fullName} uri={portraitUri(me.data?.fullName)} size={40} />
        </Pressable>
      }
      refresh={{
        refreshing: requests.isRefetching,
        onRefresh: () => {
          void requests.refetch()
          void jobs.refetch()
          void wallet.refetch()
        },
      }}
    >
      <Stack space={24}>
        {wallet.data ? <Price pesewas={wallet.data.balance} display /> : null}
        {cannotCover ? (
          <>
            <Text variant="caption" tone="danger">
              Top up to go online
            </Text>
            <Button label="Top up" onPress={() => router.push('/(ride)/wallet')} />
          </>
        ) : (
          <ModeSwitch
            value={online ? 'on' : 'off'}
            options={[
              { value: 'off', label: 'Offline' },
              { value: 'on', label: 'Online' },
            ]}
            onChange={(value) => presence.mutate(value === 'on')}
          />
        )}
        {locationDenied ? (
          <Text variant="caption" tone="danger">
            Location access is off, so customers cannot see you on the map. Turn it on in your phone
            settings.
          </Text>
        ) : null}
        {activeJob ? (
          <ActiveJobCard
            stage={activeJob.status === 'confirmed' ? 'pickup' : 'deliver'}
            from={activeJob.pickupText}
            to={activeJob.dropoffText}
            price={activeJob.price.agreed ?? activeJob.price.proposed}
            onContinue={() => router.push({ pathname: '/job/[id]', params: { id: activeJob.id } })}
          />
        ) : null}
        {sorted.length === 0 ? (
          <EmptyState
            art={online ? 'searching' : 'empty'}
            label={online ? 'No requests nearby yet.' : 'Go online to see delivery requests.'}
          />
        ) : (
          <Stack space={8}>
            {sorted.map((item) => (
              <RequestCard
                key={item.id}
                from={item.pickup.text}
                to={item.dropoff.text}
                fromPoint={item.pickup}
                toPoint={item.dropoff}
                pickupAway={formatDistance(item.pickupDistanceM)}
                expiresAt={item.searchExpiresAt}
                price={item.price.proposed}
                caption={`Trip ${formatDistance(item.distanceM)} · Fee ${formatGhs(feeForDistance(item.distanceM))}`}
                sent={item.hasPendingOffer}
                counter={item.counter}
                draft={
                  offering === item.id
                    ? {
                        price: offerPrice,
                        min: item.price.min,
                        max: item.price.max,
                      }
                    : null
                }
                accepting={accept.isPending || answerCounter.isPending || withdraw.isPending}
                sending={offer.isPending}
                onAccept={() => {
                  setError(null)
                  accept.mutate(item)
                }}
                onAcceptCounter={() => {
                  setError(null)
                  answerCounter.mutate({ order: item, take: true })
                }}
                onDeclineCounter={() => {
                  setError(null)
                  answerCounter.mutate({ order: item, take: false })
                }}
                onWithdraw={() => {
                  setError(null)
                  withdraw.mutate(item)
                }}
                onStartOffer={() => startOffer(item)}
                onCancelOffer={() => setOffering(null)}
                onPrice={setOfferPrice}
                onSendOffer={() => offer.mutate(item)}
              />
            ))}
          </Stack>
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
