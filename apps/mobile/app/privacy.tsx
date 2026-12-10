import { Linking } from 'react-native'
import { privacyPolicyUrl } from '@/lib/app-config'
import { Button, Screen, Stack, Text } from '@/ui'

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Account',
    body: 'We store your phone number and one-time passcodes to sign you in, plus the name you choose to show riders and other customers.',
  },
  {
    title: 'Places and trips',
    body: 'Saved places, pickup and drop-off locations, package details, prices, offers, and delivery photos stay with your orders so we can run and support each trip.',
  },
  {
    title: 'Contacts',
    body: 'When you pick a receiver from your contacts, only the phone number you choose is sent to Orida. Your full address book is never uploaded.',
  },
  {
    title: 'Location',
    body: 'Customers use location to set a pickup pin. Riders share background location while they are online or on a job so customers can track the delivery.',
  },
  {
    title: 'Rider documents',
    body: 'If you apply as a rider, we keep your name, vehicle plate, and the camera or gallery photos you submit for review.',
  },
  {
    title: 'Notifications and ratings',
    body: 'A push token lets us send order and wallet alerts. Ratings and wallet top-ups or fees stay with your account.',
  },
  {
    title: 'Deletion',
    body: 'Delete account on your profile removes your account from Orida. You can also email support if you need help.',
  },
  {
    title: 'Analytics',
    body: 'The Orida app does not include third-party analytics SDKs.',
  },
]

export default function PrivacyScreen() {
  const url = privacyPolicyUrl()

  return (
    <Screen
      title="Privacy"
      back
      footer={
        <Button label="Open privacy page" variant="secondary" onPress={() => void Linking.openURL(url)} />
      }
    >
      <Stack space={24}>
        <Text variant="body" tone="muted">
          Orida is a delivery app for Ghana. This screen explains what the app stores so you can review it
          without leaving the app.
        </Text>
        {SECTIONS.map((section) => (
          <Stack key={section.title} space={8}>
            <Text variant="body" style={{ fontWeight: '500' }}>
              {section.title}
            </Text>
            <Text variant="body" tone="muted">
              {section.body}
            </Text>
          </Stack>
        ))}
      </Stack>
    </Screen>
  )
}
