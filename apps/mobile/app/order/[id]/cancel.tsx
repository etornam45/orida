import { useMutation, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { cancelOrder, errorText } from '@/lib/api'
import { queryKeys } from '@/lib/query'
import { Button, List, ListRow, Screen, Stack, Text, TextField } from '@/ui'

const REASONS = [
  'Waiting too long',
  'Price is too high',
  'Entered the wrong place',
  'Found another way',
  'Changed my mind',
  'Other',
] as const

const OTHER = 'Other'
const MAX_REASON_LENGTH = 200

export default function CancelOrder() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const client = useQueryClient()
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const detail = note.trim()
  // "Other" needs a few words so the reason is useful; the others can stand alone.
  const ready = reason != null && (reason !== OTHER || detail.length > 0)

  const cancel = useMutation({
    mutationFn: () => {
      const text = reason === OTHER ? detail : detail ? `${reason}: ${detail}` : (reason ?? '')
      return cancelOrder(orderId, text.slice(0, MAX_REASON_LENGTH))
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.order(orderId) })
      router.replace('/(send)')
    },
    onError: (cause) => setError(errorText(cause)),
  })

  return (
    <Screen
      title="Cancel request"
      back
      footer={
        <Stack space={8}>
          <Button
            label="Cancel request"
            tone="danger"
            disabled={!ready || cancel.isPending}
            onPress={() => {
              setError(null)
              cancel.mutate()
            }}
          />
          <Button label="Keep request" variant="quiet" onPress={() => router.back()} />
        </Stack>
      }
    >
      <Stack space={16}>
        <Text variant="display">Why are you cancelling?</Text>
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
