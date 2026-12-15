import { formatGhs, KUMASI_CENTER } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { errorText, getOrder, setPickupPin } from '@/lib/api'
import { mapsNavigateUrl } from '@/lib/format'
import { currentPoint } from '@/lib/location'
import { queryKeys } from '@/lib/query'
import {
  Button,
  ContactRow,
  colors,
  controlHeight,
  Group,
  GroupItem,
  Icon,
  LoadError,
  MapScreen,
  RouteStops,
  SheetSkeleton,
  Stack,
  Text,
} from '@/ui'

export default function NavigateJob() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    enabled: Boolean(orderId),
    queryFn: () => getOrder(orderId),
  })
  const client = useQueryClient()
  const [pinNote, setPinNote] = useState<string | null>(null)
  const [pinError, setPinError] = useState<string | null>(null)
  const data = order.data
  // Once the package is picked up the rider's next stop is the drop-off.
  const pickedUp = data?.status === 'in_transit'
  const inexact = data != null && data.pickupAccuracy !== 'exact' && !pickedUp

  // Drops the pickup pin where the rider is standing, so the map shows the real meeting spot.
  const pin = useMutation({
    mutationFn: async () => {
      const point = await currentPoint()
      if (!point) throw new Error('Allow location access to set the meeting point')
      await setPickupPin(orderId, point.lat, point.lng)
    },
    onSuccess: async () => {
      setPinNote('Meeting point saved')
      await client.invalidateQueries({ queryKey: queryKeys.order(orderId) })
    },
    onError: (cause) => setPinError(errorText(cause)),
  })

  function navigate() {
    if (!data) return
    const stop = pickedUp ? data.dropoff : data.pickup
    void Linking.openURL(mapsNavigateUrl(stop.lat, stop.lng))
  }

  return (
    <MapScreen
      back
      center={data?.pickup ?? KUMASI_CENTER}
      markers={
        data
          ? [
              { id: 'pickup', point: data.pickup, icon: 'package' },
              { id: 'dropoff', point: data.dropoff, icon: 'packageOpen' },
            ]
          : []
      }
      fit={data ? [data.pickup, data.dropoff] : undefined}
      sheetKey="job"
      sheetHeader={
        <View
          style={{
            height: controlHeight,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <Text variant="title" numberOfLines={1} style={{ flex: 1 }}>
            {pickedUp ? 'Head to drop-off' : 'Head to pickup'}
          </Text>
          {data ? (
            <Text variant="title" style={{ fontWeight: '500' }}>
              {formatGhs(data.price.agreed ?? data.price.proposed)}
            </Text>
          ) : null}
        </View>
      }
      sheet={
        <View style={{ flex: 1 }}>
          <Stack space={16}>
            {order.isError && !data ? (
              <LoadError label="Couldn't load this job" onRetry={() => void order.refetch()} />
            ) : order.isLoading && !data ? (
              <SheetSkeleton />
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                label="Navigate"
                variant="secondary"
                flex
                disabled={!data}
                onPress={navigate}
              />
              {pickedUp ? (
                <Button
                  label="At drop-off"
                  flex
                  disabled={!data}
                  onPress={() =>
                    router.push({ pathname: '/job/[id]/deliver', params: { id: orderId } })
                  }
                />
              ) : (
                <Button
                  label="At pickup"
                  flex
                  disabled={!data}
                  onPress={() =>
                    router.push({ pathname: '/job/[id]/pickup', params: { id: orderId } })
                  }
                />
              )}
            </View>

            {data ? (
              <Group title="Route">
                <GroupItem>
                  <RouteStops
                    from={data.pickup.text}
                    to={data.dropoff.text}
                    fromPoint={data.pickup}
                    toPoint={data.dropoff}
                  />
                </GroupItem>
                {data.packageNote ? (
                  <GroupItem>
                    <Text variant="caption" tone="muted">
                      Note
                    </Text>
                    <Text variant="body">{data.packageNote}</Text>
                  </GroupItem>
                ) : null}
              </Group>
            ) : null}

            {data && inexact ? (
              <Stack space={8}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: colors.primarySoft,
                  }}
                >
                  <Icon name="pin" size={20} color={colors.primary} />
                  <Text variant="caption" tone="ink" style={{ flex: 1 }}>
                    The pickup spot is approximate. Call the sender to confirm where to meet.
                  </Text>
                </View>
                {data.status === 'confirmed' ? (
                  <>
                    <Button
                      label={pin.isPending ? 'Saving' : 'Set meeting point here'}
                      variant="secondary"
                      small
                      disabled={pin.isPending}
                      onPress={() => {
                        setPinNote(null)
                        setPinError(null)
                        pin.mutate()
                      }}
                    />
                    {pinNote ? (
                      <Text variant="caption" tone="muted" align="center">
                        {pinNote}
                      </Text>
                    ) : null}
                    {pinError ? (
                      <Text variant="caption" tone="danger" align="center">
                        {pinError}
                      </Text>
                    ) : null}
                  </>
                ) : null}
              </Stack>
            ) : null}

            {data ? (
              <Group title="Contacts">
                <GroupItem>
                  <ContactRow relation="Sender" phone={data.pickupContact} compact />
                </GroupItem>
                <GroupItem>
                  <ContactRow
                    relation="Receiver"
                    name={data.receiverName}
                    phone={data.receiverPhone}
                    compact
                  />
                </GroupItem>
              </Group>
            ) : null}

            <Stack space={8}>
              <Button
                label="Cancel order"
                variant="quiet"
                tone="danger"
                disabled={!data}
                onPress={() =>
                  router.push({ pathname: '/job/[id]/cancel', params: { id: orderId } })
                }
              />
              <Button
                label="Report a problem"
                variant="quiet"
                tone="danger"
                small
                disabled={!data}
                onPress={() =>
                  router.push({ pathname: '/job/[id]/dispute', params: { id: orderId } })
                }
              />
            </Stack>
          </Stack>
        </View>
      }
    />
  )
}
