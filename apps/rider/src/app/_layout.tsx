import { Redirect, Stack } from 'expo-router'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { AuthProvider, useAuth } from '@/lib/auth'
import { useRiderStore } from '@/lib/rider-store'
import { ThemeProvider, useTheme } from '@orida/ui'
import { StatusBar } from 'expo-status-bar'

function RiderAppContent() {
  const { loading } = useAuth()
  const { colors, isDark } = useTheme()

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.brand} />
      </View>
    )
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="request/[id]" options={{ presentation: 'card', headerShown: true, title: 'Delivery Request' }} />
        <Stack.Screen name="job/[id]" />
        <Stack.Screen name="wallet" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="(modals)" options={{ presentation: 'modal' }} />
        <Stack.Screen name="kitchen-sink" />
      </Stack>
    </>
  )
}

export default function RiderRootLayout() {
  return (
    <ThemeProvider preference="system">
      <AuthProvider>
        <RiderAppContent />
      </AuthProvider>
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
