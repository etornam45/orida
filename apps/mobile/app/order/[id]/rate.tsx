import { useMutation, useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { completeOrder, errorText, getOrder, listOffers, rateOrder } from '@/lib/api'
import { queryKeys } from '@/lib/query'
import {
  Avatar,
  Button,
  colors,
  Group,
  Icon,
  Row,
  Screen,
  SectionLabel,
  Stack,
  Text,
  TextField,
} from '@/ui'

const LABELS = ['Poor', 'Fair', 'Good', 'Great', 'Excellent']

// Quick notes. Happy ratings get praise to pick from, the rest get common problems.
const PRAISE = [
  'On time',
  'Friendly',
  'Careful with the package',
  'Easy to reach',
  'Followed the route',
]
const PROBLEMS = ['Arrived late', 'Rude', 'Package mishandled', 'Hard to reach', 'Wrong route']

const happy = (stars: number) => stars >= 4

/** One pickable note: a full-width row with a checkbox on the right. */
function NoteRow({
  label,
  selected,
  onPress,
}: {
  label: string
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        backgroundColor: selected ? colors.primarySoft : colors.white,
      }}
    >
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: selected ? colors.primary : colors.inactive,
          backgroundColor: selected ? colors.primary : colors.white,
        }}
      >
        {selected ? <Icon name="check" size={16} color={colors.white} /> : null}
      </View>
    </Pressable>
  )
}

export default function RateOrder() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderId = id ?? ''
  const [stars, setStars] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const offers = useQuery({
    queryKey: queryKeys.offers(orderId),
    enabled: Boolean(orderId),
    queryFn: () => listOffers(orderId),
  })
  const riderName = offers.data?.find((offer) => offer.status === 'accepted')?.rider.fullName
  const notes = stars === 0 ? [] : happy(stars) ? PRAISE : PROBLEMS

  const mutation = useMutation({
    mutationFn: async () => {
      if (stars < 1) throw new Error('Rating')
      const text = [...picked, comment.trim()].filter(Boolean).join('. ').slice(0, 500)
      await rateOrder(orderId, stars, text || null)
      const order = await getOrder(orderId)
      if (order.status === 'delivered') await completeOrder(orderId)
    },
    onSuccess: () => router.replace('/(send)'),
    onError: (cause) => setError(errorText(cause)),
  })

  function rate(value: number) {
    // Switching between happy and unhappy swaps the notes, so earlier picks no longer apply.
    if (stars > 0 && happy(value) !== happy(stars)) setPicked([])
    setStars(value)
  }

  function toggle(note: string) {
    setPicked((current) =>
      current.includes(note) ? current.filter((item) => item !== note) : [...current, note],
    )
  }

  return (
    <Screen
      title="Rate"
      back
      footer={
        <Stack space={8}>
          {error ? (
            <Text variant="caption" tone="danger" align="center">
              {error}
            </Text>
          ) : null}
          <Button
            label={mutation.isPending ? 'Sending' : 'Submit rating'}
            onPress={() => {
              setError(null)
              mutation.mutate()
            }}
            disabled={stars < 1 || mutation.isPending}
          />
        </Stack>
      }
    >
      <Stack space={24}>
        <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
          <Avatar name={riderName} size={88} />
          <Text variant="title" align="center">
            {riderName ? `How was ${riderName}?` : 'How was your delivery?'}
          </Text>
        </View>

        <Stack space={8}>
          <Row space={8}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`${value} ${value === 1 ? 'star' : 'stars'}`}
                onPress={() => rate(value)}
                style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon
                  name={value <= stars ? 'starFilled' : 'star'}
                  size={40}
                  color={value <= stars ? colors.primary : colors.inactive}
                />
              </Pressable>
            ))}
          </Row>
          <Text variant="body" tone={stars ? 'primary' : 'muted'} align="center">
            {stars ? LABELS[stars - 1] : 'Tap a star to rate'}
          </Text>
        </Stack>

        {stars > 0 ? (
          <Stack space={16}>
            <Stack space={8}>
              <SectionLabel label={happy(stars) ? 'What went well' : 'What went wrong'} />
              <Group>
                {notes.map((note) => (
                  <NoteRow
                    key={note}
                    label={note}
                    selected={picked.includes(note)}
                    onPress={() => toggle(note)}
                  />
                ))}
              </Group>
            </Stack>
            <TextField
              value={comment}
              onChangeText={setComment}
              placeholder="Add a note (optional)"
              maxLength={200}
            />
          </Stack>
        ) : null}
      </Stack>
    </Screen>
  )
}
