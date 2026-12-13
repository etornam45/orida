import { router } from 'expo-router'
import { useState } from 'react'
import { useRiderDraft } from '@/lib/live'
import { useMe } from '@/lib/use-data'
import { profile } from '@/ui/illustrations'
import { Button, FormArt, Screen, Stack, Steps, Text, TextField } from '@/ui'

const STEPS = ['Name', 'Bike', 'Documents'] as const

export default function RiderName() {
  const me = useMe()
  const setFullName = useRiderDraft((state) => state.setFullName)
  const [name, setName] = useState(me.data?.fullName ?? '')
  const [error, setError] = useState<string | null>(null)

  function next() {
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setError('Enter the name on your Ghana card')
      return
    }
    setFullName(trimmed)
    router.push('/become-rider/vehicle')
  }

  return (
    <Screen title="Become a rider" back footer={<Button label="Next" onPress={next} />}>
      <Stack space={32}>
        <FormArt xml={profile} height={168} />
        <Steps steps={STEPS} current={0} />
        <Text variant="title">Your name</Text>
        <TextField
          label="Full name"
          value={name}
          onChangeText={setName}
          placeholder="Kwame Mensah"
          autoComplete="name"
          textContentType="name"
          error={error}
        />
      </Stack>
    </Screen>
  )
}
