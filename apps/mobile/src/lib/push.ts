import Constants from 'expo-constants'
import { router } from 'expo-router'
import { Platform } from 'react-native'
import { setPushToken } from './api'
import { useMode } from './session'

// expo-notifications is a native module, so it loads on demand. A build made before the
// module was added fails here, cleanly, instead of crashing every screen on import.
async function loadNotifications(): Promise<typeof import('expo-notifications') | null> {
  try {
    return await import('expo-notifications')
  } catch {
    return null
  }
}

// The account and token last sent to the API, so signing in as someone else registers again.
let registered: string | null = null
let handlerInstalled = false

async function installHandler(Notifications: typeof import('expo-notifications')): Promise<void> {
  if (handlerInstalled) return
  handlerInstalled = true
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Orida',
      importance: Notifications.AndroidImportance.HIGH,
    })
  }
}

// Called when nobody is signed in: logging out clears this phone's token on the API.
export function resetPushRegistration(): void {
  registered = null
}

/**
 * Asks for notification permission and gives the API this phone's push token, so order and
 * wallet alerts arrive while the app is closed. Returns quietly when the user declines or the
 * build cannot do push.
 */
export async function registerForPush(userId: string): Promise<void> {
  const Notifications = await loadNotifications()
  if (!Notifications) return
  await installHandler(Notifications)

  let permission = await Notifications.getPermissionsAsync()
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync()
  }
  if (!permission.granted) return

  const projectId: string | undefined =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId
  if (!projectId) return

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
  const key = `${userId}:${token}`
  if (key === registered) return
  await setPushToken(token)
  registered = key
}

interface PushData {
  type?: unknown
  orderId?: unknown
}

// Opens the screen a notification is about.
export function openFromNotification(data: PushData | null | undefined): void {
  const type = typeof data?.type === 'string' ? data.type : ''
  const orderId = typeof data?.orderId === 'string' ? data.orderId : ''

  if (type === 'wallet.dunning') {
    useMode.getState().setMode('ride')
    router.push('/(ride)/wallet')
    return
  }
  if (
    (type === 'offer.countered' || type === 'request.new') &&
    useMode.getState().mode === 'ride'
  ) {
    router.push('/(ride)')
    return
  }
  if (!orderId) return
  if (type === 'offer.new') {
    router.push({ pathname: '/order/[id]', params: { id: orderId } })
    return
  }
  router.push({ pathname: '/order/[id]/track', params: { id: orderId } })
}

// Listens for taps on notifications, including the one that launched the app.
export async function listenForNotificationTaps(): Promise<() => void> {
  const Notifications = await loadNotifications()
  if (!Notifications) return () => undefined

  const launch = await Notifications.getLastNotificationResponseAsync()
  if (launch) openFromNotification(launch.notification.request.content.data)

  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    openFromNotification(response.notification.request.content.data)
  })
  return () => subscription.remove()
}
