import {
  ApiError,
  haversineMeters,
  isWithinServiceArea,
  MAPBOX_PERMANENT_MAX_DRIFT_M,
  MAPBOX_SEARCH_LIMIT,
} from '@orida/shared'
import { env } from '../config/env'
import { getServiceConfig } from '../modules/config/app-settings'

const FORWARD_URL = 'https://api.mapbox.com/search/geocode/v6/forward'
const METERS_PER_DEG_LAT = 111_320

export interface MapboxGeocodeHit {
  id: string
  name: string
  area: string | null
  lat: number
  lng: number
}

interface MapboxFeature {
  geometry?: { coordinates?: [number, number] }
  properties?: {
    mapbox_id?: string
    full_address?: string
    name?: string
    place_formatted?: string
    context?: {
      place?: { name?: string }
      locality?: { name?: string }
      district?: { name?: string }
    }
  }
}

interface MapboxResponse {
  features?: MapboxFeature[]
}

function serviceAreaBbox(service: Awaited<ReturnType<typeof getServiceConfig>>): string {
  const latRad = (service.lat * Math.PI) / 180
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos(latRad)
  const dLat = service.radiusM / METERS_PER_DEG_LAT
  const dLng = service.radiusM / metersPerDegLng
  const minLng = service.lng - dLng
  const minLat = service.lat - dLat
  const maxLng = service.lng + dLng
  const maxLat = service.lat + dLat
  return `${minLng},${minLat},${maxLng},${maxLat}`
}

function featureToHit(
  feature: MapboxFeature,
  service: Awaited<ReturnType<typeof getServiceConfig>>,
): MapboxGeocodeHit | null {
  const coords = feature.geometry?.coordinates
  if (!coords || coords.length < 2) return null
  const [lng, lat] = coords
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (!isWithinServiceArea({ lat, lng }, { lat: service.lat, lng: service.lng }, service.radiusM)) {
    return null
  }

  const props = feature.properties
  const id = props?.mapbox_id ? `mapbox:${props.mapbox_id}` : `mapbox:${lng.toFixed(5)},${lat.toFixed(5)}`
  const name = props?.full_address?.trim() || props?.name?.trim()
  if (!name) return null
  const area =
    props?.context?.locality?.name ??
    props?.context?.place?.name ??
    props?.context?.district?.name ??
    props?.place_formatted ??
    null

  return { id, name, area, lat, lng }
}

async function forwardGeocode(input: {
  q: string
  lat?: number
  lng?: number
  permanent: boolean
  limit: number
}): Promise<MapboxGeocodeHit[]> {
  const token = env.MAPBOX_ACCESS_TOKEN
  if (!token) return []
  const service = await getServiceConfig()

  const params = new URLSearchParams({
    q: input.q,
    access_token: token,
    country: 'gh',
    autocomplete: input.permanent ? 'false' : 'true',
    limit: String(input.limit),
    bbox: serviceAreaBbox(service),
  })
  if (input.permanent) params.set('permanent', 'true')
  if (input.lat !== undefined && input.lng !== undefined) {
    params.set('proximity', `${input.lng},${input.lat}`)
  }

  let response: Response
  try {
    response = await fetch(`${FORWARD_URL}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    })
  } catch {
    throw new ApiError('GEO_PROVIDER_UNAVAILABLE', 503, 'Address lookup is temporarily unavailable')
  }

  if (!response.ok) {
    throw new ApiError('GEO_PROVIDER_UNAVAILABLE', 503, 'Address lookup is temporarily unavailable')
  }

  const body = (await response.json()) as MapboxResponse
  const hits: MapboxGeocodeHit[] = []
  for (const feature of body.features ?? []) {
    const hit = featureToHit(feature, service)
    if (hit) hits.push(hit)
  }
  return hits
}

export async function temporaryGeocode(input: {
  q: string
  lat?: number
  lng?: number
  limit?: number
}): Promise<MapboxGeocodeHit[]> {
  const token = env.MAPBOX_ACCESS_TOKEN
  if (!token) return []
  try {
    return await forwardGeocode({
      q: input.q,
      lat: input.lat,
      lng: input.lng,
      permanent: false,
      limit: input.limit ?? MAPBOX_SEARCH_LIMIT,
    })
  } catch (error) {
    if (error instanceof ApiError && error.code === 'GEO_PROVIDER_UNAVAILABLE') return []
    throw error
  }
}

export async function permanentGeocode(input: {
  q: string
  expected?: { lat: number; lng: number }
}): Promise<MapboxGeocodeHit> {
  const hits = await forwardGeocode({
    q: input.q,
    lat: input.expected?.lat,
    lng: input.expected?.lng,
    permanent: true,
    limit: 1,
  })
  const hit = hits[0]
  if (!hit) {
    throw ApiError.validation('Could not confirm that address')
  }
  if (input.expected) {
    const drift = haversineMeters(hit, input.expected)
    if (drift > MAPBOX_PERMANENT_MAX_DRIFT_M) {
      throw ApiError.validation('Confirmed address moved too far from the selected place')
    }
  }
  return hit
}
