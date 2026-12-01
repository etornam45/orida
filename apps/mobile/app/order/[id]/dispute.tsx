import { useMutation, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { errorText, openDispute } from '@/lib/api'
import { queryKeys } from '@/lib/query'
import { Button, List, ListRow, Screen, Stack, Text, TextField } from '@/ui'

const REASONS = [
  'Package damaged',
  'Package missing or not delivered',
  'Wrong person received it',
  'Price or payment problem',
  'Rude or unsafe behaviour',
  'Other',
] as const

const OTHER = 'Other'
const MAX_REASON_LENGTH = 1000

// Shared by the sender and the rider: either side can report a problem with an order.
export default function DisputeOrder() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const client = useQueryClient()
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const detail = note.trim()
  // "Other" needs a few words; a listed reason can stand alone.
  const ready = reason != null && (reason !== OTHER || detail.length >= 5)

  const submit = useMutation({
    mutationFn: () => {
      const text = reason === OTHER ? detail : detail ? `${reason}: ${detail}` : (reason ?? '')
      return openDispute(orderId, text.slice(0, MAX_REASON_LENGTH))
    },
    onSuccess: async () => {
      setSent(true)
      await client.invalidateQueries({ queryKey: queryKeys.order(orderId) })
      await client.invalidateQueries({ queryKey: queryKeys.orders('sent') })
      await client.invalidateQueries({ queryKey: queryKeys.orders('jobs') })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  if (sent) {
    return (
      <Screen
        title="Report a problem"
        back
        footer={<Button label="Done" onPress={() => router.back()} />}
      >
        <Stack space={16}>
          <Text variant="display">We got your report</Text>
          <Text variant="body" tone="muted">
            Our team will review this order and follow up with you.
          </Text>
        </Stack>
      </Screen>
    )
  }

  return (
    <Screen
      title="Report a problem"
      back
      footer={
        <Stack space={8}>
          <Button
            label={submit.isPending ? 'Sending' : 'Send report'}
            tone="danger"
            disabled={!ready || submit.isPending}
            onPress={() => {
              setError(null)
              submit.mutate()
            }}
          />
          <Button label="Not now" variant="quiet" onPress={() => router.back()} />
        </Stack>
      }
    >
      <Stack space={16}>
        <Text variant="display">What went wrong?</Text>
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
            placeholder={reason === OTHER ? 'Tell us what happened' : 'Add details (optional)'}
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
