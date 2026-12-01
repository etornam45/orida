import { Stack } from 'expo-router'
import { colors } from '@/ui'

export default function OrderIdLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
      <Stack.Screen name="cancel" options={{ presentation: 'fullScreenModal' }} />
      <Stack.Screen name="dispute" options={{ presentation: 'fullScreenModal' }} />
    </Stack>
  )
}
