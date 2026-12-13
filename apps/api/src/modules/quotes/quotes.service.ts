import {
  ApiError,
  assertLatLng,
  calculatePriceBand,
  GeoError,
  isWithinServiceArea,
} from '@orida/shared'
import { sql } from '../../db/client'
import { getServiceConfig } from '../config/app-settings'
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

  // Quotes keep temporary Mapbox coordinates for the price preview. Permanent
  // geocoding runs only when the order (or saved place) is created.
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

function requireInServiceArea(
  point: ResolvedQuotePoint,
  field: string,
  service: Awaited<ReturnType<typeof getServiceConfig>>,
): void {
  if (!isWithinServiceArea(point, { lat: service.lat, lng: service.lng }, service.radiusM)) {
    throw new ApiError('OUTSIDE_SERVICE_AREA', 422, `${field} is outside the Orida service area`, {
      radiusM: service.radiusM,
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
  const [pickup, dropoff, config, service] = await Promise.all([
    resolvePoint(body.pickup),
    resolvePoint(body.dropoff),
    getPricingConfig(),
    getServiceConfig(),
  ])

  requireInServiceArea(pickup, 'Pickup', service)
  requireInServiceArea(dropoff, 'Dropoff', service)

  const distanceM = await distanceMeters(pickup, dropoff)
  if (distanceM < service.quoteMinM) {
    throw new ApiError('QUOTE_DISTANCE_INVALID', 422, 'Pickup and dropoff are too close together')
  }
  if (distanceM > service.quoteMaxM) {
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
