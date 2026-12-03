import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import {
  logout as apiLogout,
  getSession,
  onSessionExpired,
  type Session,
  setSession,
} from './lib/api'

interface AuthValue {
  session: Session | null
  signIn: (session: Session) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setCurrent] = useState<Session | null>(getSession())

  useEffect(() => {
    onSessionExpired(() => setCurrent(null))
  }, [])

  const value: AuthValue = {
    session,
    signIn: (next) => {
      setSession(next)
      setCurrent(next)
    },
    signOut: async () => {
      await apiLogout()
      setCurrent(null)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
