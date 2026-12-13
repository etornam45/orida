import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { secureStorage } from './session'

export interface TripPoint {
  lat: number
  lng: number
  text: string
  accuracy: 'exact' | 'landmark'
  // Temporary Mapbox suggestion; permanent geocode runs only when the order is created.
  source?: 'mapbox'
}

export type TripTarget = 'pickup' | 'dropoff'

interface TripState {
  pickup: TripPoint | null
  dropoff: TripPoint | null
  center: { lat: number; lng: number } | null
  setPickup: (point: TripPoint) => void
  setDropoff: (point: TripPoint) => void
  setCenter: (point: { lat: number; lng: number }) => void
  clearPickup: () => void
  clearDropoff: () => void
  reset: () => void
}

export const useTrip = create<TripState>()((set) => ({
  pickup: null,
  dropoff: null,
  center: null,
  setPickup: (pickup) => set({ pickup }),
  setDropoff: (dropoff) => set({ dropoff }),
  setCenter: (center) => set({ center }),
  clearPickup: () => set({ pickup: null, dropoff: null }),
  clearDropoff: () => set({ dropoff: null }),
  reset: () => set({ pickup: null, dropoff: null }),
}))

export interface RecentPlace {
  id: string
  name: string
  area: string | null
  lat: number
  lng: number
  // How precisely the spot is known; places found by search are landmarks.
  accuracy?: 'exact' | 'landmark'
}

const RECENTS_MAX = 6

interface RecentsState {
  places: RecentPlace[]
  remember: (place: RecentPlace) => void
}

export const useRecents = create<RecentsState>()(
  persist(
    (set) => ({
      places: [],
      remember: (place) =>
        set((state) => ({
          places: [place, ...state.places.filter((item) => item.id !== place.id)].slice(
            0,
            RECENTS_MAX,
          ),
        })),
    }),
    {
      name: 'orida.recents',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({ places: state.places }),
    },
  ),
)
