import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { AuthProvider } from '@/lib/auth'
import { TripProvider } from '@/lib/trip'
import { ThemeProvider, useTheme } from '@orida/ui'

function CustomerAppContent() {
  const { colors, isDark } = useTheme()

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="order/new" />
        <Stack.Screen name="order/[id]" />
        <Stack.Screen name="place-picker" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="profile" />
        <Stack.Screen name="(modals)" options={{ presentation: 'modal' }} />
        <Stack.Screen name="kitchen-sink" />
      </Stack>
    </>
  )
}

export default function RootLayout() {
  return (
    <ThemeProvider preference="system">
      <AuthProvider>
        <TripProvider>
          <CustomerAppContent />
        </TripProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
