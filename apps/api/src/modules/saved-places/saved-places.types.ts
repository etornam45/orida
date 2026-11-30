export interface SavedPlace {
  id: string
  label: string
  addressText: string
  landmark: string | null
  lat: number
  lng: number
  lastUsedAt: string
}

export interface SavedPlacePoint {
  lat: number
  lng: number
  addressText: string
  label: string
  landmark?: string | null
}

export interface UpdateSavedPlaceInput {
  label?: string
  addressText?: string
  landmark?: string | null
  lat?: number
  lng?: number
}
