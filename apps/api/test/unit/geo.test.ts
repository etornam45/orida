import { describe, expect, it } from 'bun:test'
import {
  assertLatLng,
  GeoError,
  haversineMeters,
  isValidLatLng,
  isWithinServiceArea,
  KUMASI_CENTER,
} from '@orida/shared'

describe('coordinates', () => {
  it('validates latitude and longitude ranges', () => {
    expect(isValidLatLng({ lat: 6.6885, lng: -1.6244 })).toBe(true)
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false)
    expect(isValidLatLng({ lat: 0, lng: 181 })).toBe(false)
    expect(isValidLatLng({ lat: Number.NaN, lng: 0 })).toBe(false)
    expect(() => assertLatLng({ lat: 91, lng: 0 })).toThrow(GeoError)
  })

  it('computes haversine distance and service-area membership', () => {
    expect(haversineMeters(KUMASI_CENTER, KUMASI_CENTER)).toBe(0)
    const nearby = { lat: KUMASI_CENTER.lat + 0.01, lng: KUMASI_CENTER.lng }
    expect(haversineMeters(KUMASI_CENTER, nearby)).toBeGreaterThan(1_000)
    expect(haversineMeters(KUMASI_CENTER, nearby)).toBeLessThan(1_200)
    expect(isWithinServiceArea(nearby)).toBe(true)
    expect(isWithinServiceArea({ lat: 5.6, lng: -0.2 })).toBe(false)
  })
})
