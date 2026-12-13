import { KUMASI_CENTER } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Share, View } from 'react-native'
import { errorText, getOrder, listOffers, rotateDeliveryCode } from '@/lib/api'
import { useLive } from '@/lib/live'
import { orderStatus } from '@/lib/order-status'
import { queryKeys } from '@/lib/query'
import { forgetDeliveryCode, readDeliveryCode, saveDeliveryCode } from '@/lib/session'
import {
  Avatar,
  Button,
  CallButton,
  CodeCard,
  colors,
  controlHeight,
  Icon,
  LoadError,
  MapScreen,
  PriceCard,
  RouteCard,
  Row,
  SheetSkeleton,
  Stack,
  StatusPill,
  Text,
} from '@/ui'

// What the customer most wants to know right now.
function headlineFor(status: string | undefined, label: string | undefined): string {
  if (status === 'confirmed') return 'Rider is heading to pickup'
  if (status === 'in_transit') return 'Package is on the way'
  if (status === 'delivered' || status === 'completed') return 'Package delivered'
  return label ?? 'Your order'
}

function spacedCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code
}

// Text the customer can send to the receiver with everything they need to hand over.
function shareMessage(
  order: {
    pickup: { text: string }
    dropoff: { text: string }
    receiverPhone: string
  },
  code: string,
  riderName: string,
): string {
  return [
    'Orida delivery',
    `Delivery code: ${spacedCode(code)}`,
    `Pickup: ${order.pickup.text}`,
    `Drop-off: ${order.dropoff.text}`,
    `Receiver: ${order.receiverPhone}`,
    `Rider: ${riderName}`,
    'Share the code with the rider only at drop-off.',
  ].join('\n')
}

function shareCode(
  order: Parameters<typeof shareMessage>[0] | undefined,
  code: string,
  riderName: string,
): Promise<unknown> {
  if (!order || !code) return Promise.resolve()
  return Share.share({ message: shareMessage(order, code, riderName) })
}

export default function TrackOrder() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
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
  })
  const code = useQuery({
    queryKey: ['delivery-code', orderId],
    enabled: Boolean(orderId),
    queryFn: () => readDeliveryCode(orderId),
  })
  const rider = useLive((state) => state.rider)
  const client = useQueryClient()
  const [center, setCenter] = useState(order.data?.pickup ?? KUMASI_CENTER)
  const [codeError, setCodeError] = useState<string | null>(null)

  useEffect(() => {
    if (order.data) setCenter(order.data.pickup)
  }, [order.data])

  const data = order.data
  const status = data?.status

  // The code is stored on this phone only. When it is missing (new phone, cleared data) the
  // customer can issue a fresh one until pickup.
  const newCode = useMutation({
    mutationFn: async () => {
      const fresh = await rotateDeliveryCode(orderId)
      await saveDeliveryCode(orderId, fresh)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['delivery-code', orderId] }),
    onError: (cause) => setCodeError(errorText(cause)),
  })

  useEffect(() => {
    if (status === 'delivered' || status === 'completed' || status === 'cancelled') {
      void forgetDeliveryCode(orderId)
    }
  }, [status, orderId])
  const view = status ? orderStatus(status) : null
  // A rider is assigned and the trip is not over: this is when paying and the code matter.
  const live = status === 'confirmed' || status === 'in_transit'
  const delivered = status === 'delivered'
  const accepted = offers.data?.find((offer) => offer.status === 'accepted')
  const riderName = accepted?.rider.fullName ?? 'Your rider'

  const points = [...(data ? [data.pickup, data.dropoff] : []), ...(live && rider ? [rider] : [])]
  const markers = [
    data ? { id: 'pickup', point: data.pickup, icon: 'package' as const } : null,
    data ? { id: 'dropoff', point: data.dropoff, icon: 'packageOpen' as const } : null,
    live && rider ? { id: 'rider', point: rider, icon: 'bike' as const } : null,
  ].filter((marker): marker is NonNullable<typeof marker> => marker != null)

  const vehicle = accepted?.rider.vehicle
  const riderPhone = accepted?.rider.phone
  const vehicleLine = vehicle
    ? [vehicle.color, vehicle.makeModel].filter(Boolean).join(' ') || 'Motorbike'
    : null
  const rating = accepted?.rider.ratingAvg
  const hasRating = rating != null && (accepted?.rider.ratingCount ?? 0) > 0
  const fare = data ? (data.price.agreed ?? data.price.proposed) : 0
  // Under the rider's name: how soon they reach the pickup, then what they ride.
  const details = [
    status === 'confirmed' && accepted?.etaMinutes ? `${accepted.etaMinutes} min away` : null,
    vehicle ? `${vehicleLine} · ${vehicle.plateNo}` : vehicleLine,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <MapScreen
      back
      center={center}
      markers={markers}
      fit={points.length >= 2 ? points : undefined}
      sheetKey="track"
      sheetHeader={
        live ? (
          // The status as a small title, with the rider's card right beneath it.
          <View style={{ gap: 8 }}>
            <Text variant="caption" tone="primary" style={{ fontWeight: '500' }} numberOfLines={1}>
              {headlineFor(status, view?.label)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={accepted?.rider.fullName} size={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text
                    variant="body"
                    style={{ fontWeight: '500', flexShrink: 1 }}
                    numberOfLines={1}
                  >
                    {riderName}
                  </Text>
                  {hasRating ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                      <Icon name="star" size={14} color={colors.primary} />
                      <Text variant="caption" tone="muted">
                        {rating.toFixed(1)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {details ? (
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {details}
                  </Text>
                ) : null}
              </View>
              {riderPhone ? (
                <CallButton phone={riderPhone} label={`Call ${riderName}`} size={48} />
              ) : null}
            </View>
          </View>
        ) : (
          <View style={{ height: controlHeight, justifyContent: 'center' }}>
            <Text variant="title" numberOfLines={1}>
              {headlineFor(status, view?.label)}
            </Text>
          </View>
        )
      }
      sheet={
        <View style={{ flex: 1 }}>
          <Stack space={24}>
            {order.isError && !data ? (
              <LoadError label="Couldn't load this order" onRetry={() => void order.refetch()} />
            ) : order.isLoading && !data ? (
              <SheetSkeleton />
            ) : null}
            {view && !live && !delivered ? (
              <StatusPill icon={view.icon} label={view.label} tone={view.tone} />
            ) : null}

            {live && code.data ? (
              <CodeCard
                label="Delivery code"
                code={code.data}
                onShare={() => void shareCode(data, code.data ?? '', riderName)}
              />
            ) : null}

            {live && code.data ? (
              <View
                style={{
                  padding: 12,
                  borderRadius: 8,
                  backgroundColor: colors.dangerSoft,
                }}
              >
                <Row space={8}>
                  <Icon name="triangleAlert" size={20} color={colors.danger} />
                  <Text variant="body" tone="danger" style={{ flex: 1 }}>
                    Only share the delivery code at drop-off.
                  </Text>
                </Row>
              </View>
            ) : null}

            {live && code.isFetched && !code.data ? (
              <View
                style={{
                  gap: 12,
                  padding: 12,
                  borderRadius: 8,
                  backgroundColor: colors.primarySoft,
                }}
              >
                <Text variant="body" style={{ fontWeight: '500' }}>
                  Delivery code not on this phone
                </Text>
                <Text variant="caption" tone="muted">
                  {status === 'confirmed'
                    ? 'Get a new code to hand over at drop-off. The old one stops working.'
                    : 'The package is already on its way, so the code can no longer be changed. Contact support if the receiver needs it.'}
                </Text>
                {status === 'confirmed' ? (
                  <Button
                    label={newCode.isPending ? 'Getting code' : 'Get a new code'}
                    variant="secondary"
                    small
                    disabled={newCode.isPending}
                    onPress={() => {
                      setCodeError(null)
                      newCode.mutate()
                    }}
                  />
                ) : null}
                {codeError ? (
                  <Text variant="caption" tone="danger">
                    {codeError}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {data ? <RouteCard from={data.pickup.text} to={data.dropoff.text} /> : null}

            {data && live ? (
              <PriceCard
                label="Pay the rider"
                caption={data.price.agreed ? 'Agreed price' : 'Asking price'}
                pesewas={fare}
              />
            ) : null}

            {delivered ? (
              <Button
                label="Rate your rider"
                onPress={() =>
                  router.push({ pathname: '/order/[id]/rate', params: { id: orderId } })
                }
              />
            ) : null}
            {!live && !delivered ? (
              <Button label="Back home" variant="quiet" onPress={() => router.replace('/(send)')} />
            ) : null}

            {status === 'confirmed' ? (
              <Button
                label="Cancel order"
                variant="quiet"
                tone="danger"
                small
                onPress={() =>
                  router.push({ pathname: '/order/[id]/cancel', params: { id: orderId } })
                }
              />
            ) : null}

            {status === 'confirmed' ||
            status === 'in_transit' ||
            status === 'delivered' ||
            status === 'completed' ? (
              <Button
                label="Report a problem"
                variant="quiet"
                tone="danger"
                small
                onPress={() =>
                  router.push({ pathname: '/order/[id]/dispute', params: { id: orderId } })
                }
              />
            ) : null}
          </Stack>
        </View>
      }
    />
  )
}
