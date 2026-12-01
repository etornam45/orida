import { create } from 'zustand'

interface LiveState {
  rider: { lat: number; lng: number } | null
  setRider: (point: { lat: number; lng: number } | null) => void
}

export const useLive = create<LiveState>((set) => ({
  rider: null,
  setRider: (rider) => set({ rider }),
}))

// True while the rider needs to share their position but location access is refused.
export const useLocationDenied = create<{
  denied: boolean
  setDenied: (denied: boolean) => void
}>((set) => ({
  denied: false,
  setDenied: (denied) => set({ denied }),
}))

interface DraftState {
  fullName: string
  plateNo: string
  makeModel: string
  color: string
  hasBox: boolean
  setFullName: (fullName: string) => void
  setVehicle: (vehicle: {
    plateNo: string
    makeModel: string
    color: string
    hasBox: boolean
  }) => void
}

export const useRiderDraft = create<DraftState>((set) => ({
  fullName: '',
  plateNo: '',
  makeModel: '',
  color: '',
  hasBox: false,
  setFullName: (fullName) => set({ fullName }),
  setVehicle: (vehicle) => set(vehicle),
}))
