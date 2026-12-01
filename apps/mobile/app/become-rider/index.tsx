import { router } from 'expo-router'
import { useState } from 'react'
import { useRiderDraft } from '@/lib/live'
import { useMe } from '@/lib/use-data'
import { Button, Screen, TextField } from '@/ui'

export default function RiderName() {
  const me = useMe()
  const setFullName = useRiderDraft((state) => state.setFullName)
  const [name, setName] = useState(me.data?.fullName ?? '')
  const [error, setError] = useState<string | null>(null)

  function next() {
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setError('Name')
      return
    }
    setFullName(trimmed)
    router.push('/become-rider/vehicle')
  }

  return (
    <Screen title="Rider" back footer={<Button label="Next" onPress={next} />}>
      <TextField value={name} onChangeText={setName} placeholder="Name" error={error} />
    </Screen>
  )
}
