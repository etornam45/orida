import { create } from 'zustand'

export type RiderStatus = 'pending' | 'approved' | 'rejected' | 'suspended'

export interface WalletState {
  balancePesewas: number
  availablePesewas: number
  creditLimitPesewas: number
  owedPesewas: number
  isRestricted: boolean
}

interface RiderAppState {
  isOnline: boolean
  status: RiderStatus
  wallet: WalletState
  currentLocation: { lat: number; lng: number } | null
  setIsOnline: (online: boolean) => void
  setStatus: (status: RiderStatus) => void
  setWallet: (wallet: Partial<WalletState>) => void
  setCurrentLocation: (loc: { lat: number; lng: number } | null) => void
}

export const useRiderStore = create<RiderAppState>((set) => ({
  isOnline: false,
  status: 'approved', // default or loaded from /me
  wallet: {
    balancePesewas: 1200,
    availablePesewas: 2200,
    creditLimitPesewas: 1000,
    owedPesewas: 0,
    isRestricted: false,
  },
  currentLocation: { lat: 6.6885, lng: -1.6244 },
  setIsOnline: (isOnline) => set({ isOnline }),
  setStatus: (status) => set({ status }),
  setWallet: (wallet) => set((s) => ({ wallet: { ...s.wallet, ...wallet } })),
  setCurrentLocation: (currentLocation) => set({ currentLocation }),
}))
