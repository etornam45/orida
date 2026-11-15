import { KUMASI_CENTER, SERVICE_AREA_RADIUS_M } from './constants'

export interface GeoPoint {
  lat: number
  lng: number
}

export class GeoError extends Error {
  readonly code = 'INVALID_COORDINATES'
  constructor(message: string) {
    super(message)
    this.name = 'GeoError'
  }
}

export function isValidLatLng(point: GeoPoint): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  )
}

export function assertLatLng(point: GeoPoint): GeoPoint {
  if (!isValidLatLng(point))
    throw new GeoError('Coordinates must be valid latitude/longitude values')
  return point
}

const EARTH_RADIUS_M = 6_371_000

function toRadians(value: number): number {
  return (value * Math.PI) / 180
}

export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  assertLatLng(a)
  assertLatLng(b)

  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const lat1 = toRadians(a.lat)
  const lat2 = toRadians(b.lat)

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))))
}

export function isWithinServiceArea(
  point: GeoPoint,
  center: GeoPoint = KUMASI_CENTER,
  radiusM = SERVICE_AREA_RADIUS_M,
): boolean {
  return haversineMeters(point, center) <= radiusM
}
