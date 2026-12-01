import { focusManager, QueryClient } from '@tanstack/react-query'
import { AppState, type AppStateStatus } from 'react-native'

focusManager.setEventListener((handleFocus) => {
  const onChange = (status: AppStateStatus) => handleFocus(status === 'active')
  const subscription = AppState.addEventListener('change', onChange)
  return () => subscription.remove()
})

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5_000 },
  },
})

export const queryKeys = {
  me: ['me'] as const,
  orders: (scope: 'sent' | 'jobs') => ['orders', scope] as const,
  order: (id: string) => ['order', id] as const,
  offers: (id: string) => ['offers', id] as const,
  places: ['saved-places'] as const,
  requests: ['requests'] as const,
  wallet: ['wallet'] as const,
  ledger: ['ledger'] as const,
  earnings: ['earnings'] as const,
  documents: ['documents'] as const,
}
