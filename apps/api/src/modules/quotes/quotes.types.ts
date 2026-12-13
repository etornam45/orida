import type { PackageSize } from '@orida/shared'

export interface QuotePointInput {
  placeId?: string
  lat?: number
  lng?: number
  text?: string
  // Temporary Mapbox suggestion confirmed without moving the pin.
  source?: 'mapbox'
}

export interface QuoteBody {
  pickup: QuotePointInput
  dropoff: QuotePointInput
  packageSize: PackageSize
}

export interface ResolvedQuotePoint {
  lat: number
  lng: number
  text: string
  placeId?: string
}

export interface QuoteResult {
  distanceM: number
  price: {
    min: number
    max: number
    suggested: number
    currency: 'GHS'
  }
  pickup: ResolvedQuotePoint
  dropoff: ResolvedQuotePoint
  packageSize: PackageSize
}
