import type { ApiSession } from '@orida/api-client'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { API_URL, createApi } from './api'
import { loadStoredSession, saveStoredSession } from './storage'

interface AuthContextValue {
  session: ApiSession | null
  loading: boolean
  client: ReturnType<typeof createApi>['client']
  persistSession: (session: ApiSession | null) => Promise<void>
  refreshSession: () => Promise<boolean>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function isSession(value: unknown): value is ApiSession {
  if (!value || typeof value !== 'object') return false
  const candidate = value as ApiSession
  return (
    typeof candidate.user?.id === 'string' &&
    typeof candidate.tokens?.accessToken === 'string' &&
    typeof candidate.tokens?.refreshToken === 'string'
  )
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ApiSession | null>(null)
  const [loading, setLoading] = useState(true)
  const sessionRef = useRef<ApiSession | null>(null)
  const clientRef = useRef<ReturnType<typeof createApi> | null>(null)

  const persistSession = useCallback(async (next: ApiSession | null) => {
    sessionRef.current = next
    setSession(next)
    await saveStoredSession(next)
  }, [])

  if (!clientRef.current) {
    clientRef.current = createApi(API_URL, {
      getSession: () => sessionRef.current,
      setSession: persistSession,
      onSessionExpired: () => persistSession(null),
    })
  }

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const stored = await loadStoredSession()
        if (active && isSession(stored)) {
          sessionRef.current = stored
          setSession(stored)
          void clientRef.current?.refresh()
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const signOut = useCallback(async () => {
    const current = sessionRef.current
    if (current) {
      await clientRef.current?.client.v1.auth.logout
        .post({ refreshToken: current.tokens.refreshToken })
        .catch(() => undefined)
    }
    await persistSession(null)
  }, [persistSession])

  const refreshSession = useCallback(async () => {
    return (await clientRef.current?.refresh()) ?? false
  }, [])

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        client: clientRef.current.client,
        persistSession,
        refreshSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
