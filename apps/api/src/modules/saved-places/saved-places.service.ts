import { ApiError, assertLatLng, GeoError } from '@orida/shared'
import { sql } from '../../db/client'
import { permanentGeocode } from '../../lib/mapbox-geocode'
import { newId } from '../../lib/tokens'
import { getLimitsConfig } from '../config/app-settings'
import { getPlace } from '../places/places.service'
import * as repo from './saved-places.repo'
import type { SavedPlace, SavedPlacePoint, UpdateSavedPlaceInput } from './saved-places.types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function validId(id: string): boolean {
  return UUID_RE.test(id)
}

function requireLabel(value: string): string {
  const label = value.trim()
  if (label.length < 1 || label.length > 40) {
    throw ApiError.validation('Label must be between 1 and 40 characters')
  }
  return label
}

function requireAddress(value: string): string {
  const address = value.trim()
  if (address.length < 1 || address.length > 200) {
    throw ApiError.validation('Address must be between 1 and 200 characters')
  }
  return address
}

function requireLandmark(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null
  const landmark = value.trim()
  if (landmark.length > 200) throw ApiError.validation('Landmark must be at most 200 characters')
  return landmark.length === 0 ? null : landmark
}

function requirePoint(lat: number | undefined, lng: number | undefined) {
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

export async function listSavedPlaces(userId: string): Promise<SavedPlace[]> {
  return repo.listForUser(userId)
}

export interface CreateSavedPlaceBody {
  label: string
  placeId?: string
  lat?: number
  lng?: number
  addressText?: string
  landmark?: string | null
  source?: 'mapbox'
}

export async function createSavedPlace(
  userId: string,
  body: CreateSavedPlaceBody,
): Promise<SavedPlace> {
  const label = requireLabel(body.label)
  let point: SavedPlacePoint

  if (body.placeId) {
    const place = await getPlace(body.placeId)
    point = {
      lat: place.lat,
      lng: place.lng,
      label,
      addressText: body.addressText ? requireAddress(body.addressText) : place.name,
      landmark: requireLandmark(body.landmark),
    }
  } else if (body.source === 'mapbox') {
    if (!body.addressText) throw ApiError.validation('addressText is required for Mapbox places')
    const addressText = requireAddress(body.addressText)
    let expected: { lat: number; lng: number } | undefined
    if (body.lat !== undefined || body.lng !== undefined) {
      expected = requirePoint(body.lat, body.lng)
    }
    const hit = await permanentGeocode({ q: addressText, expected })
    point = {
      lat: hit.lat,
      lng: hit.lng,
      label,
      addressText: hit.name,
      landmark: requireLandmark(body.landmark),
    }
  } else {
    const coordinates = requirePoint(body.lat, body.lng)
    if (!body.addressText) throw ApiError.validation('addressText is required for pinned places')
    point = {
      ...coordinates,
      label,
      addressText: requireAddress(body.addressText),
      landmark: requireLandmark(body.landmark),
    }
  }

  return sql.begin(async (tx) => {
    await repo.lockUser(tx, userId)
    const count = await repo.countForUser(tx, userId)
    const limits = await getLimitsConfig()
    if (count >= limits.savedPlacesMax) {
      throw new ApiError(
        'SAVED_PLACE_LIMIT_REACHED',
        409,
        `You can save up to ${limits.savedPlacesMax} places`,
      )
    }
    return repo.createForUser(tx, userId, newId(), point)
  })
}

export interface UpdateSavedPlaceBody {
  label?: string
  addressText?: string
  landmark?: string | null
  lat?: number
  lng?: number
}

export async function updateSavedPlace(
  userId: string,
  id: string,
  body: UpdateSavedPlaceBody,
): Promise<SavedPlace> {
  if (!validId(id)) throw new ApiError('SAVED_PLACE_NOT_FOUND', 404, 'Saved place not found')

  const input: UpdateSavedPlaceInput = {}
  if (body.label !== undefined) input.label = requireLabel(body.label)
  if (body.addressText !== undefined) input.addressText = requireAddress(body.addressText)
  if (body.landmark !== undefined) input.landmark = requireLandmark(body.landmark)
  if (body.lat !== undefined || body.lng !== undefined) {
    const point = requirePoint(body.lat, body.lng)
    input.lat = point.lat
    input.lng = point.lng
  }

  const saved = await repo.updateOwned(userId, id, input)
  if (!saved) throw new ApiError('SAVED_PLACE_NOT_FOUND', 404, 'Saved place not found')
  return saved
}

export async function deleteSavedPlace(userId: string, id: string): Promise<void> {
  if (!validId(id)) throw new ApiError('SAVED_PLACE_NOT_FOUND', 404, 'Saved place not found')
  const deleted = await repo.deleteOwned(userId, id)
  if (!deleted) throw new ApiError('SAVED_PLACE_NOT_FOUND', 404, 'Saved place not found')
}

export async function useSavedPlace(userId: string, id: string): Promise<void> {
  if (!validId(id)) throw new ApiError('SAVED_PLACE_NOT_FOUND', 404, 'Saved place not found')
  const touched = await repo.touchOwned(userId, id)
  if (!touched) throw new ApiError('SAVED_PLACE_NOT_FOUND', 404, 'Saved place not found')
}
