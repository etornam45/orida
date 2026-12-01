import { useMutation, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { errorText, riderCancelOrder } from '@/lib/api'
import { queryKeys } from '@/lib/query'
import { Button, List, ListRow, Screen, Stack, Text, TextField } from '@/ui'

const REASONS = [
  "Can't reach the sender",
  "Can't reach the receiver",
  'Package is not as described',
  'Vehicle problem',
  'Emergency',
  'Other',
] as const

const OTHER = 'Other'
const MAX_REASON_LENGTH = 200

export default function CancelJob() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const client = useQueryClient()
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const detail = note.trim()
  const ready = reason != null && (reason !== OTHER || detail.length > 0)

  const cancel = useMutation({
    mutationFn: () => {
      const text = reason === OTHER ? detail : detail ? `${reason}: ${detail}` : (reason ?? '')
      return riderCancelOrder(orderId, text.slice(0, MAX_REASON_LENGTH))
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.order(orderId) }),
        client.invalidateQueries({ queryKey: queryKeys.orders('jobs') }),
      ])
      router.replace('/(ride)/jobs')
    },
    onError: (cause) => setError(errorText(cause)),
  })

  return (
    <Screen
      title="Cancel order"
      back
      footer={
        <Stack space={8}>
          <Button
            label="Cancel order"
            tone="danger"
            disabled={!ready || cancel.isPending}
            onPress={() => {
              setError(null)
              cancel.mutate()
            }}
          />
          <Button label="Keep order" variant="quiet" onPress={() => router.back()} />
        </Stack>
      }
    >
      <Stack space={16}>
        <Stack space={8}>
          <Text variant="display">Why are you cancelling?</Text>
          <Text variant="body" tone="muted">
            The customer is told right away. The platform fee you paid for this job is not refunded,
            and cancelling often can affect your account.
          </Text>
        </Stack>
        <List>
          {REASONS.map((item) => (
            <ListRow
              key={item}
              label={item}
              selected={reason === item}
              onPress={() => setReason(item)}
            />
          ))}
        </List>
        {reason ? (
          <TextField
            value={note}
            onChangeText={setNote}
            maxLength={MAX_REASON_LENGTH}
            placeholder={reason === OTHER ? 'Tell us why' : 'Add details (optional)'}
            returnKeyType="done"
          />
        ) : null}
        {error ? (
          <Text variant="caption" tone="danger">
            {error}
          </Text>
        ) : null}
      </Stack>
    </Screen>
  )
}
