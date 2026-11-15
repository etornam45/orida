import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const KEY = 'orida.session.v1'

export async function loadStoredSession(): Promise<unknown | null> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  }
  const raw = await SecureStore.getItemAsync(KEY)
  return raw ? JSON.parse(raw) : null
}

export async function saveStoredSession(session: unknown | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return
    if (session) window.localStorage.setItem(KEY, JSON.stringify(session))
    else window.localStorage.removeItem(KEY)
    return
  }
  if (session) await SecureStore.setItemAsync(KEY, JSON.stringify(session))
  else await SecureStore.deleteItemAsync(KEY)
}
