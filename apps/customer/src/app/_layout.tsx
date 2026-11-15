import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { AuthProvider } from '@/lib/auth'
import { TripProvider } from '@/lib/trip'
import { colors } from '@/theme'

export default function RootLayout() {
  return (
    <AuthProvider>
      <TripProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
      </TripProvider>
    </AuthProvider>
  )
}
