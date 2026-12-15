import { feeForDistance, formatGhs } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, Switch, View } from 'react-native'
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
import { currentPoint, lastKnownPoint } from '@/lib/location'
import { queryKeys } from '@/lib/query'
import type { AvailableOrder, Me } from '@/lib/types'
import { useMe } from '@/lib/use-data'
import {
  ActiveJobCard,
  Avatar,
  Button,
  colors,
  EmptyState,
  Icon,
  OrderListSkeleton,
  portraitUri,
  radius,
  RequestCard,
  Screen,
  SectionLabel,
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
      // Do not wait on a fresh GPS fix here — that made the switch feel stuck.
      if (!online) return setPresence({ online: false })
      const point = await lastKnownPoint()
      return setPresence({ online: true, lat: point?.lat, lng: point?.lng })
    },
    onMutate: async (next) => {
      setError(null)
      await client.cancelQueries({ queryKey: queryKeys.me })
      const previous = client.getQueryData<Me>(queryKeys.me)
      client.setQueryData<Me>(queryKeys.me, (current) => {
        if (!current?.rider) return current
        return { ...current, rider: { ...current.rider, isOnline: next } }
      })
      return { previous }
    },
    onSuccess: (result) => {
      setBlocked(false)
      setError(null)
      client.setQueryData<Me>(queryKeys.me, (current) => {
        if (!current?.rider) return current
        return { ...current, rider: { ...current.rider, isOnline: result.online } }
      })
      void client.invalidateQueries({ queryKey: queryKeys.me })
    },
    onError: (cause, _next, context) => {
      if (context?.previous) client.setQueryData(queryKeys.me, context.previous)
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

  const busyId =
    (accept.isPending && accept.variables?.id) ||
    (answerCounter.isPending && answerCounter.variables?.order.id) ||
    (withdraw.isPending && withdraw.variables?.id) ||
    (offer.isPending && offer.variables?.id) ||
    null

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
          <Avatar name={me.data?.fullName} uri={portraitUri(me.data?.fullName)} size={30} />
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
        <View
          style={{
            gap: 12,
            marginTop: 8,
            padding: 12,
            borderRadius: radius,
            backgroundColor: colors.white,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <Text variant="title" style={{ flex: 1, fontWeight: '500', lineHeight: 31 }}>
              {presence.isPending
                ? presence.variables
                  ? 'Going online…'
                  : 'Going offline…'
                : online
                  ? 'Online'
                  : 'Offline'}
            </Text>
            {cannotCover ? (
              <Button
                label="Top up"
                small
                onPress={() => router.push('/(ride)/wallet')}
              />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {presence.isPending ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : null}
                <Switch
                  value={online}
                  disabled={presence.isPending}
                  onValueChange={(value) => presence.mutate(value)}
                  trackColor={{ false: colors.hairline, true: colors.primary }}
                  thumbColor={colors.paper}
                  ios_backgroundColor={colors.hairline}
                />
              </View>
            )}
          </View>
          {cannotCover ? (
            <Text variant="caption" tone="danger">
              Top up to go online
            </Text>
          ) : null}

          {wallet.data ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open wallet"
              onPress={() => router.push('/(ride)/wallet')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Icon name="wallet" size={16} color={colors.muted} />
              <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                Wallet
              </Text>
              <Text variant="body" style={{ fontWeight: '500' }}>
                {formatGhs(wallet.data.balance)}
              </Text>
            </Pressable>
          ) : null}

          {locationDenied ? (
            <Text variant="caption" tone="danger">
              Location is off. Customers cannot see you on the map until you turn it on in Settings.
            </Text>
          ) : null}

          {error ? (
            <Text variant="caption" tone="danger">
              {error}
            </Text>
          ) : null}
        </View>

        {activeJob ? (
          <ActiveJobCard
            stage={activeJob.status === 'confirmed' ? 'pickup' : 'deliver'}
            from={activeJob.pickupText}
            to={activeJob.dropoffText}
            price={activeJob.price.agreed ?? activeJob.price.proposed}
            onContinue={() => router.push({ pathname: '/job/[id]', params: { id: activeJob.id } })}
          />
        ) : null}

        {requests.isLoading && !requests.data ? (
          <Stack space={8}>
            <SectionLabel label="Nearby" />
            <OrderListSkeleton count={2} />
          </Stack>
        ) : sorted.length === 0 ? (
          <EmptyState
            art={online ? 'searching' : 'empty'}
            label={online ? 'No requests nearby yet.' : 'Go online to see delivery requests.'}
          />
        ) : (
          <Stack space={8}>
            <SectionLabel label="Nearby" />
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
                accepting={busyId === item.id && !offer.isPending}
                sending={offer.isPending && busyId === item.id}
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
      </Stack>
    </Screen>
  )
}
