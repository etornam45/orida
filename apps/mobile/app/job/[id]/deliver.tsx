import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { errorText, getOrder, markDelivered, uploadImage } from '@/lib/api'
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
  SectionLabel,
  Stack,
  Text,
  TextField,
} from '@/ui'

const CODE_LENGTH = 6

export default function DeliverJob() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const client = useQueryClient()
  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    enabled: Boolean(orderId),
    queryFn: () => getOrder(orderId),
  })
  const [code, setCode] = useState('')
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [error, setError] = useState<string | null>(null)

  const codeReady = code.length === CODE_LENGTH
  const ready = codeReady && photo != null

  async function capture() {
    setError(null)
    const shot = await getPhoto()
    if (shot) setPhoto(shot)
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!photo) throw new Error('Photo')
      const key = await uploadImage('dropoff', photo.uri, photo.contentType)
      await markDelivered(orderId, code, key)
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.orders('jobs') })
      await client.invalidateQueries({ queryKey: queryKeys.order(orderId) })
      await client.invalidateQueries({ queryKey: queryKeys.earnings })
      router.replace('/(ride)/jobs')
    },
    onError: (cause) => setError(errorText(cause)),
  })

  const data = order.data

  return (
    <Screen
      title="Drop-off"
      back
      footer={
        <Stack space={8}>
          {error ? (
            <Text variant="caption" tone="danger" align="center">
              {error}
            </Text>
          ) : null}
          <Button
            label={mutation.isPending ? 'Completing' : 'Complete delivery'}
            disabled={!ready || mutation.isPending}
            onPress={() => {
              setError(null)
              mutation.mutate()
            }}
          />
          <Button
            label="Cancel order"
            variant="quiet"
            tone="danger"
            disabled={mutation.isPending}
            onPress={() => router.push({ pathname: '/job/[id]/cancel', params: { id: orderId } })}
          />
        </Stack>
      }
    >
      <Stack space={24}>
        {order.isError && !data ? (
          <LoadError label="Couldn't load this job" onRetry={() => void order.refetch()} />
        ) : null}

        <Stack space={8}>
          <SectionLabel label="Delivery code" />
          <TextField
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
            keyboardType="number-pad"
            maxLength={CODE_LENGTH}
            placeholder="000000"
            accessibilityLabel="Delivery code"
            inputStyle={{
              height: 64,
              fontSize: 28,
              letterSpacing: 8,
              textAlign: 'center',
            }}
          />
        </Stack>

        <PhotoProof
          uri={photo?.uri ?? null}
          label="Add a photo"
          disabled={mutation.isPending}
          onPress={() => void capture()}
        />

        {data ? (
          <Group>
            <GroupItem>
              <PlaceRow kind="dropoff" text={data.dropoff.text} point={data.dropoff} />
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
      </Stack>
    </Screen>
  )
}
