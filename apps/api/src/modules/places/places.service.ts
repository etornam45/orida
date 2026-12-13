import {
  ApiError,
  assertLatLng,
  GeoError,
  MAPBOX_SEARCH_LIMIT,
  PLACES_NEARBY_MAX_RADIUS_M,
  PLACES_NEARBY_RADIUS_M,
  PLACES_REVERSE_MAX_RADIUS_M,
  PLACES_REVERSE_RADIUS_M,
  PLACES_SEARCH_DEFAULT_LIMIT,
  PLACES_SEARCH_MAX_LIMIT,
  PLACES_SEARCH_MIN_CHARS,
} from '@orida/shared'
import { temporaryGeocode } from '../../lib/mapbox-geocode'
import * as repo from './places.repo'
import type { NearbyPlacesInput, PlaceSummary, SearchPlacesInput } from './places.types'

function parsePoint(
  lat: number | undefined,
  lng: number | undefined,
): { lat: number; lng: number } {
  if (lat === undefined || lng === undefined) {
    throw ApiError.validation('Both lat and lng are required')
  }
  try {
    return assertLatLng({ lat, lng })
  } catch (error) {
    if (error instanceof GeoError) throw ApiError.validation(error.message)
    throw error
  }
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined) return PLACES_SEARCH_DEFAULT_LIMIT
  return Math.min(PLACES_SEARCH_MAX_LIMIT, Math.max(1, Math.trunc(limit)))
}

export async function searchPlaces(
  input: Omit<SearchPlacesInput, 'limit'> & { limit?: number },
): Promise<PlaceSummary[]> {
  const q = input.q.trim()
  if (q.length < PLACES_SEARCH_MIN_CHARS) {
    throw ApiError.validation(`Search needs at least ${PLACES_SEARCH_MIN_CHARS} characters`)
  }

  let lat: number | undefined
  let lng: number | undefined
  if (input.lat !== undefined || input.lng !== undefined) {
    const point = parsePoint(input.lat, input.lng)
    lat = point.lat
    lng = point.lng
  }

  return repo.searchPlaces({ q, lat, lng, limit: clampLimit(input.limit) })
}

export async function searchMapboxPlaces(
  input: Omit<SearchPlacesInput, 'limit'> & { limit?: number },
): Promise<PlaceSummary[]> {
  const q = input.q.trim()
  if (q.length < PLACES_SEARCH_MIN_CHARS) {
    throw ApiError.validation(`Search needs at least ${PLACES_SEARCH_MIN_CHARS} characters`)
  }

  let lat: number | undefined
  let lng: number | undefined
  if (input.lat !== undefined || input.lng !== undefined) {
    const point = parsePoint(input.lat, input.lng)
    lat = point.lat
    lng = point.lng
  }

  const limit = Math.min(MAPBOX_SEARCH_LIMIT, clampLimit(input.limit))
  const hits = await temporaryGeocode({ q, lat, lng, limit })
  return hits.map((hit) => ({
    id: hit.id,
    name: hit.name,
    altNames: [],
    category: null,
    area: hit.area,
    lat: hit.lat,
    lng: hit.lng,
    distanceM: null,
    source: 'mapbox' as const,
  }))
}

export async function nearbyPlaces(
  input: Omit<NearbyPlacesInput, 'radiusM' | 'limit'> & {
    radiusM?: number
    limit?: number
  },
): Promise<PlaceSummary[]> {
  const point = parsePoint(input.lat, input.lng)
  const radiusM =
    input.radiusM === undefined
      ? PLACES_NEARBY_RADIUS_M
      : Math.min(PLACES_NEARBY_MAX_RADIUS_M, Math.max(50, Math.trunc(input.radiusM)))

  return repo.nearbyPlaces({ ...point, radiusM, limit: clampLimit(input.limit) })
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function getPlace(id: string): Promise<PlaceSummary> {
  if (!UUID_RE.test(id)) throw new ApiError('PLACE_NOT_FOUND', 404, 'Place not found')
  const place = await repo.findPlaceById(id)
  if (!place) throw new ApiError('PLACE_NOT_FOUND', 404, 'Place not found')
  return place
}

export async function reversePlace(
  lat: number,
  lng: number,
  radiusM?: number,
): Promise<{ place: PlaceSummary | null; distanceM: number | null }> {
  const point = parsePoint(lat, lng)
  const radius =
    radiusM === undefined
      ? PLACES_REVERSE_RADIUS_M
      : Math.min(PLACES_REVERSE_MAX_RADIUS_M, Math.max(25, Math.trunc(radiusM)))
  const place = await repo.reversePlace(point.lat, point.lng, radius)
  return { place, distanceM: place?.distanceM ?? null }
}
