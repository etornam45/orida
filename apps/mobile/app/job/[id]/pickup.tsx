import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { errorText, getOrder, markPickup, uploadImage } from '@/lib/api'
import { getPhoto, type Photo } from '@/lib/photo'
import { queryKeys } from '@/lib/query'
import {
  Button,
  ContactRow,
  Group,
  GroupItem,
  LoadError,
  PhotoProof,
  PlaceRow,
  Screen,
  Stack,
  Text,
} from '@/ui'

export default function PickupJob() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const client = useQueryClient()
  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    enabled: Boolean(orderId),
    queryFn: () => getOrder(orderId),
  })
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function capture() {
    setError(null)
    const shot = await getPhoto()
    if (shot) setPhoto(shot)
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!photo) throw new Error('Photo')
      const key = await uploadImage('pickup', photo.uri, photo.contentType)
      await markPickup(orderId, key)
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.orders('jobs') })
      await client.invalidateQueries({ queryKey: queryKeys.order(orderId) })
      // Back to the job details, which now point to the drop-off.
      if (router.canGoBack()) router.back()
      else router.replace({ pathname: '/job/[id]', params: { id: orderId } })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  const data = order.data

  return (
    <Screen
      title="Pickup"
      back
      footer={
        <Stack space={8}>
          {error ? (
            <Text variant="caption" tone="danger" align="center">
              {error}
            </Text>
          ) : null}
          <Button
            label={mutation.isPending ? 'Saving' : 'Confirm pickup'}
            disabled={!photo || mutation.isPending}
            onPress={() => {
              setError(null)
              mutation.mutate()
            }}
          />
        </Stack>
      }
    >
      <Stack space={24}>
        <Text variant="display">At the pickup</Text>

        {order.isError && !data ? (
          <LoadError label="Couldn't load this job" onRetry={() => void order.refetch()} />
        ) : null}

        {data ? (
          <Group>
            <GroupItem>
              <PlaceRow kind="pickup" text={data.pickup.text} point={data.pickup} />
            </GroupItem>
            <GroupItem>
              <ContactRow relation="Sender" phone={data.pickupContact} compact />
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

        <PhotoProof
          uri={photo?.uri ?? null}
          label="Add a photo"
          disabled={mutation.isPending}
          onPress={() => void capture()}
        />
      </Stack>
    </Screen>
  )
}
