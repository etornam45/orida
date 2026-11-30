import {
  ApiError,
  assertLatLng,
  calculatePriceBand,
  GeoError,
  isWithinServiceArea,
  QUOTE_MAX_DISTANCE_M,
  QUOTE_MIN_DISTANCE_M,
  SERVICE_AREA_RADIUS_M,
} from '@orida/shared'
import { sql } from '../../db/client'
import { getPlace } from '../places/places.service'
import { getPricingConfig } from './pricing-config'
import type { QuoteBody, QuotePointInput, QuoteResult, ResolvedQuotePoint } from './quotes.types'

async function resolvePoint(input: QuotePointInput): Promise<ResolvedQuotePoint> {
  if (input.placeId) {
    const place = await getPlace(input.placeId)
    return {
      lat: place.lat,
      lng: place.lng,
      text: input.text?.trim() || place.name,
      placeId: place.id,
    }
  }

  if (input.lat === undefined || input.lng === undefined) {
    throw ApiError.validation('Each point needs a placeId or both lat and lng')
  }

  let point: { lat: number; lng: number }
  try {
    point = assertLatLng({ lat: input.lat, lng: input.lng })
  } catch (error) {
    if (error instanceof GeoError) throw ApiError.validation(error.message)
    throw error
  }

  return {
    ...point,
    text: input.text?.trim() || 'Pinned location',
  }
}

function requireInServiceArea(point: ResolvedQuotePoint, field: string): void {
  if (!isWithinServiceArea(point)) {
    throw new ApiError('OUTSIDE_SERVICE_AREA', 422, `${field} is outside the Orida service area`, {
      radiusM: SERVICE_AREA_RADIUS_M,
    })
  }
}

async function distanceMeters(a: ResolvedQuotePoint, b: ResolvedQuotePoint): Promise<number> {
  const [row] = await sql<{ distance_m: number | string }[]>`
    SELECT ST_Distance(
      ST_MakePoint(${a.lng}, ${a.lat})::geography,
      ST_MakePoint(${b.lng}, ${b.lat})::geography
    ) AS distance_m
  `
  return Math.round(Number(row?.distance_m ?? 0))
}

export async function createQuote(body: QuoteBody): Promise<QuoteResult> {
  const [pickup, dropoff, config] = await Promise.all([
    resolvePoint(body.pickup),
    resolvePoint(body.dropoff),
    getPricingConfig(),
  ])

  requireInServiceArea(pickup, 'Pickup')
  requireInServiceArea(dropoff, 'Dropoff')

  const distanceM = await distanceMeters(pickup, dropoff)
  if (distanceM < QUOTE_MIN_DISTANCE_M) {
    throw new ApiError('QUOTE_DISTANCE_INVALID', 422, 'Pickup and dropoff are too close together')
  }
  if (distanceM > QUOTE_MAX_DISTANCE_M) {
    throw new ApiError('QUOTE_DISTANCE_INVALID', 422, 'This delivery distance is too long')
  }

  const band = calculatePriceBand(distanceM, config)

  return {
    distanceM,
    price: {
      min: band.min,
      max: band.max,
      suggested: band.suggested,
      currency: band.currency,
    },
    pickup,
    dropoff,
    packageSize: body.packageSize,
  }
}
