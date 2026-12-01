import type { ApiSession } from '@orida/api-client'
import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'

export const secureStorage: StateStorage = {
  getItem: (name) => SecureStore.getItemAsync(name),
  setItem: (name, value) => SecureStore.setItemAsync(name, value),
  removeItem: (name) => SecureStore.deleteItemAsync(name),
}

interface SessionState {
  session: ApiSession | null
  hydrated: boolean
  setSession: (session: ApiSession | null) => void
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      hydrated: false,
      setSession: (session) => set({ session }),
    }),
    {
      name: 'orida.session',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => () => {
        useSession.setState({ hydrated: true })
      },
    },
  ),
)

export type AppMode = 'send' | 'ride'

interface ModeState {
  mode: AppMode
  hydrated: boolean
  setMode: (mode: AppMode) => void
}

export const useMode = create<ModeState>()(
  persist(
    (set) => ({
      mode: 'send',
      hydrated: false,
      setMode: (mode) => set({ mode }),
    }),
    {
      name: 'orida.mode',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({ mode: state.mode }),
      onRehydrateStorage: () => () => {
        useMode.setState({ hydrated: true })
      },
    },
  ),
)

const CODES = 'orida.codes'
const MOMO = 'orida.momo'

export async function saveDeliveryCode(orderId: string, code: string): Promise<void> {
  const current = await readCodes()
  current[orderId] = code
  await SecureStore.setItemAsync(CODES, JSON.stringify(current))
}

// A code is only useful until its order ends, so finished orders do not keep one.
export async function forgetDeliveryCode(orderId: string): Promise<void> {
  const current = await readCodes()
  if (!(orderId in current)) return
  delete current[orderId]
  await SecureStore.setItemAsync(CODES, JSON.stringify(current))
}

export async function readDeliveryCode(orderId: string): Promise<string | null> {
  const current = await readCodes()
  return current[orderId] ?? null
}

async function readCodes(): Promise<Record<string, string>> {
  const raw = await SecureStore.getItemAsync(CODES)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, string>
  } catch {
    return {}
  }
}

export interface SavedMomo {
  network: 'mtn' | 'telecel' | 'at'
  number: string
}

export async function saveMomo(value: SavedMomo): Promise<void> {
  await SecureStore.setItemAsync(MOMO, JSON.stringify(value))
}

export async function readMomo(): Promise<SavedMomo | null> {
  const raw = await SecureStore.getItemAsync(MOMO)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as SavedMomo
    if (!parsed.network || !parsed.number) return null
    return parsed
  } catch {
    return null
  }
}
