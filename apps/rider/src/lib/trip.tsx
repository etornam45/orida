import type { PackageSize } from '@orida/shared'
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'

export interface TripPoint {
  lat: number
  lng: number
  text: string
  placeId?: string
}

export interface QuoteResult {
  distanceM: number
  price: { min: number; max: number; suggested: number; currency: 'GHS' }
  pickup: { lat: number; lng: number; text: string; placeId?: string }
  dropoff: { lat: number; lng: number; text: string; placeId?: string }
  packageSize: PackageSize
}

interface TripContextValue {
  pickup: TripPoint | null
  dropoff: TripPoint | null
  packageSize: PackageSize
  quote: QuoteResult | null
  setPickup: (point: TripPoint | null) => void
  setDropoff: (point: TripPoint | null) => void
  setPackageSize: (size: PackageSize) => void
  setQuote: (quote: QuoteResult | null) => void
  swap: () => void
}

const TripContext = createContext<TripContextValue | null>(null)

export function TripProvider({ children }: { children: ReactNode }) {
  const [pickup, setPickupState] = useState<TripPoint | null>(null)
  const [dropoff, setDropoffState] = useState<TripPoint | null>(null)
  const [packageSize, setPackageSize] = useState<PackageSize>('small')
  const [quote, setQuote] = useState<QuoteResult | null>(null)

  const setPickup = (point: TripPoint | null) => {
    setPickupState(point)
    setQuote(null)
  }

  const setDropoff = (point: TripPoint | null) => {
    setDropoffState(point)
    setQuote(null)
  }

  const swap = () => {
    setPickupState(dropoff)
    setDropoffState(pickup)
    setQuote(null)
  }

  const value = useMemo(
    () => ({
      pickup,
      dropoff,
      packageSize,
      quote,
      setPickup,
      setDropoff,
      setPackageSize,
      setQuote,
      swap,
    }),
    [pickup, dropoff, packageSize, quote],
  )

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>
}

export function useTrip(): TripContextValue {
  const value = useContext(TripContext)
  if (!value) throw new Error('useTrip must be used inside TripProvider')
  return value
}
