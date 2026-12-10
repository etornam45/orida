import { Linking } from 'react-native'
import { supportEmail } from '@/lib/app-config'
import { Button, Screen, Stack, Text } from '@/ui'

export default function SupportScreen() {
  const email = supportEmail()
  const mailto = `mailto:${email}?subject=${encodeURIComponent('Orida support')}`

  return (
    <Screen
      title="Support"
      back
      footer={<Button label="Email support" onPress={() => void Linking.openURL(mailto)} />}
    >
      <Stack space={16}>
        <Text variant="body" tone="muted">
          Message the Orida team at {email}. Include your phone number and the order id if the issue is
          about a specific trip.
        </Text>
        <Text variant="body" tone="muted">
          We help with account access, deliveries, rider applications, and wallet top-ups.
        </Text>
      </Stack>
    </Screen>
  )
}
