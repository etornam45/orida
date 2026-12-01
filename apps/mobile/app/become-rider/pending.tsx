import { router } from 'expo-router'
import { useMe } from '@/lib/use-data'
import { Button, Screen, Stack, StatusLabel } from '@/ui'

export default function RiderPending() {
  const me = useMe()
  const status = me.data?.rider?.status ?? 'pending'
  const label = status === 'rejected' ? 'Rejected' : status === 'approved' ? 'Approved' : 'Pending'

  return (
    <Screen
      title="Rider"
      footer={<Button label="Done" onPress={() => router.replace('/(send)/profile')} />}
    >
      <Stack space={24}>
        <StatusLabel icon="bike" label={label} />
      </Stack>
    </Screen>
  )
}
