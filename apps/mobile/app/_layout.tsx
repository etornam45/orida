import 'react-native-gesture-handler'
import 'react-native-reanimated'
import '@/lib/location'
import '@/lib/mapbox'

import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit'
import { REALTIME_EVENTS } from '@orida/shared'
import { QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { listOrders } from '@/lib/api'
import { useLive } from '@/lib/live'
import { syncLocationSharing } from '@/lib/location'
import { listenForNotificationTaps, registerForPush, resetPushRegistration } from '@/lib/push'
import { queryClient, queryKeys } from '@/lib/query'
import { onRealtime, realtime } from '@/lib/realtime'
import { useMode, useSession } from '@/lib/session'
import { useMe } from '@/lib/use-data'
import { AnimatedSplash, colors, Toaster } from '@/ui'

void SplashScreen.preventAutoHideAsync().catch(() => undefined)

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  })
  const fontsReady = fontsLoaded || Boolean(fontError)
  const [splashVisible, setSplashVisible] = useState(true)
  // Keep the router/map unmounted during the stroke so the draw stays on the UI thread.
  const [appMounted, setAppMounted] = useState(false)
  const hydrated = useSession((state) => state.hydrated)
  const modeHydrated = useMode((state) => state.hydrated)
  const appReady = hydrated && modeHydrated && fontsReady

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.paper }}>
        <QueryClientProvider client={queryClient}>
          <StatusBar style={splashVisible ? 'light' : 'dark'} />
          <Bridges />
          {fontsReady && appMounted ? (
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.paper },
              }}
            >
              <Stack.Screen name="search" options={{ presentation: 'modal' }} />
            </Stack>
          ) : null}
          <Toaster />
          {splashVisible ? (
            <AnimatedSplash
              ready={appReady}
              onReveal={() => setAppMounted(true)}
              onFinish={() => setSplashVisible(false)}
            />
          ) : null}
        </QueryClientProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  )
}

function Bridges() {
  return (
    <>
      <RealtimeBridge />
      <LocationBridge />
      <PushBridge />
    </>
  )
}

// Registers this phone for push once someone is signed in, and opens the screen a tapped
// notification is about.
function PushBridge() {
  const userId = useSession((state) => state.session?.user.id ?? null)

  useEffect(() => {
    if (!userId) {
      resetPushRegistration()
      return
    }
    void registerForPush(userId).catch(() => undefined)
    let stop: (() => void) | undefined
    let cancelled = false
    void listenForNotificationTaps()
      .then((remove) => {
        if (cancelled) remove()
        else stop = remove
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      stop?.()
    }
  }, [userId])

  return null
}

function RealtimeBridge() {
  const token = useSession((state) => state.session?.tokens.accessToken ?? null)
  const setRider = useLive((state) => state.setRider)
  const client = useQueryClient()

  useEffect(() => {
    if (!token) {
      realtime.close()
      return
    }
    realtime.connect()
    return () => realtime.close()
  }, [token])

  useEffect(() => {
    return onRealtime((event, payload) => {
      if (event === REALTIME_EVENTS.requestNew && useMode.getState().mode !== 'ride') return
      if (event === REALTIME_EVENTS.riderLocation && payload && typeof payload === 'object') {
        const point = payload as { lat?: unknown; lng?: unknown }
        if (typeof point.lat === 'number' && typeof point.lng === 'number') {
          setRider({ lat: point.lat, lng: point.lng })
        }
      }
      void client.invalidateQueries()
    })
  }, [client, setRider])

  return null
}

function LocationBridge() {
  const session = useSession((state) => state.session)
  const mode = useMode((state) => state.mode)
  const me = useMe()
  const approved = me.data?.rider?.status === 'approved'
  const jobs = useQuery({
    queryKey: queryKeys.orders('jobs'),
    enabled: Boolean(session && approved),
    queryFn: () => listOrders({ scope: 'jobs', limit: 20 }),
  })
  const onJob = jobs.data?.some(
    (order) => order.status === 'confirmed' || order.status === 'in_transit',
  )
  const online = mode === 'ride' && Boolean(me.data?.rider?.isOnline)

  useEffect(() => {
    void syncLocationSharing(Boolean(online || onJob))
  }, [online, onJob])

  return null
}
