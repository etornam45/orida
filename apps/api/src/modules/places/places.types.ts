export type PlaceSource = 'catalog' | 'mapbox'

export interface PlaceSummary {
  id: string
  name: string
  altNames: string[]
  category: string | null
  area: string | null
  lat: number
  lng: number
  distanceM: number | null
  source: PlaceSource
}

export interface SearchPlacesInput {
  q: string
  lat?: number
  lng?: number
  limit: number
}

export interface NearbyPlacesInput {
  lat: number
  lng: number
  radiusM: number
  limit: number
}
