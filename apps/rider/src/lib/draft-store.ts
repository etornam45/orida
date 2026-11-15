import { create } from 'zustand'
import type { PackageSize } from '@orida/shared'

export interface PlacePoint {
  placeId?: string
  lat: number
  lng: number
  text: string
  landmark?: string
}

export interface QuoteData {
  distanceM: number
  price: {
    min: number
    max: number
    suggested: number
    currency: 'GHS'
  }
}

interface DraftOrderState {
  pickup: PlacePoint | null
  dropoff: PlacePoint | null
  packageSize: PackageSize
  packageNote: string
  receiverName: string
  receiverPhone: string
  quote: QuoteData | null
  proposedPrice: number | null
  pickupAccuracy: 'exact' | 'landmark' | 'area'

  setPickup: (point: PlacePoint | null) => void
  setDropoff: (point: PlacePoint | null) => void
  setPackageSize: (size: PackageSize) => void
  setPackageNote: (note: string) => void
  setReceiver: (name: string, phone: string) => void
  setQuote: (quote: QuoteData | null) => void
  setProposedPrice: (price: number | null) => void
  setPickupAccuracy: (accuracy: 'exact' | 'landmark' | 'area') => void
  reset: () => void
}

export const useDraftOrderStore = create<DraftOrderState>((set) => ({
  pickup: null,
  dropoff: null,
  packageSize: 'small',
  packageNote: '',
  receiverName: '',
  receiverPhone: '',
  quote: null,
  proposedPrice: null,
  pickupAccuracy: 'landmark',

  setPickup: (pickup) => set({ pickup, quote: null, proposedPrice: null }),
  setDropoff: (dropoff) => set({ dropoff, quote: null, proposedPrice: null }),
  setPackageSize: (packageSize) => set({ packageSize, quote: null, proposedPrice: null }),
  setPackageNote: (packageNote) => set({ packageNote }),
  setReceiver: (receiverName, receiverPhone) => set({ receiverName, receiverPhone }),
  setQuote: (quote) =>
    set({
      quote,
      proposedPrice: quote?.price.suggested ?? null,
    }),
  setProposedPrice: (proposedPrice) => set({ proposedPrice }),
  setPickupAccuracy: (pickupAccuracy) => set({ pickupAccuracy }),
  reset: () =>
    set({
      pickup: null,
      dropoff: null,
      packageSize: 'small',
      packageNote: '',
      receiverName: '',
      receiverPhone: '',
      quote: null,
      proposedPrice: null,
      pickupAccuracy: 'landmark',
    }),
}))
