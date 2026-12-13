import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, resetDatabase } from '../helpers'

const places = {
  kejetia: {
    id: crypto.randomUUID(),
    name: 'Kejetia Market',
    altNames: ['Kumasi Central Market'],
    area: 'Kejetia',
  },
  asafo: { id: crypto.randomUUID(), name: 'Asafo Market', altNames: [], area: 'Asafo' },
  adum: {
    id: crypto.randomUUID(),
    name: 'Adum Post Office',
    altNames: ['Adum Post'],
    area: 'Adum',
  },
}

const coords = {
  kejetia: { lat: 6.6885, lng: -1.6244 },
  asafo: { lat: 6.6833, lng: -1.6122 },
  adum: { lat: 6.697, lng: -1.624 },
}

async function seedPlaces(): Promise<void> {
  await sql`
    INSERT INTO places (id, name, alt_names, category, point, area, source)
    VALUES
      (${places.kejetia.id}, ${places.kejetia.name}, ${places.kejetia.altNames}, 'market',
        ST_SetSRID(ST_MakePoint(${coords.kejetia.lng}, ${coords.kejetia.lat}), 4326)::geography,
        ${places.kejetia.area}, 'osm'),
      (${places.asafo.id}, ${places.asafo.name}, ${places.asafo.altNames}, 'market',
        ST_SetSRID(ST_MakePoint(${coords.asafo.lng}, ${coords.asafo.lat}), 4326)::geography,
        ${places.asafo.area}, 'osm'),
      (${places.adum.id}, ${places.adum.name}, ${places.adum.altNames}, 'post_office',
        ST_SetSRID(ST_MakePoint(${coords.adum.lng}, ${coords.adum.lat}), 4326)::geography,
        ${places.adum.area}, 'osm')
  `
}

let token = ''

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  token = (await loginAs()).token
  await seedPlaces()
})

describe('places: search', () => {
  it('requires auth', async () => {
    const response = await apiRequest('/v1/places/search?q=kejetia')
    expect(response.status).toBe(401)
  })

  it('ranks exact and prefix matches first', async () => {
    const response = await apiRequest('/v1/places/search?q=Kejetia', { token })
    expect(response.status).toBe(200)
    expect(response.body[0].id).toBe(places.kejetia.id)
  })

  it('matches alternate names', async () => {
    const response = await apiRequest('/v1/places/search?q=Kumasi%20Central', { token })
    expect(response.status).toBe(200)
    expect(response.body.map((place: any) => place.id)).toContain(places.kejetia.id)
  })

  it('includes distance and prefers nearby matches when coordinates are sent', async () => {
    const response = await apiRequest(
      `/v1/places/search?q=Market&lat=${coords.asafo.lat}&lng=${coords.asafo.lng}&limit=1`,
      { token },
    )
    expect(response.status).toBe(200)
    expect(response.body[0].id).toBe(places.asafo.id)
    expect(response.body[0].distanceM).toBeLessThan(50)
  })

  it('rejects a query that is too short', async () => {
    const response = await apiRequest('/v1/places/search?q=K', { token })
    expect(response.status).toBe(422)
  })

  it('rejects a partial coordinate pair', async () => {
    const response = await apiRequest(`/v1/places/search?q=Market&lat=${coords.asafo.lat}`, {
      token,
    })
    expect(response.status).toBe(422)
  })
})

describe('places: nearby and reverse', () => {
  it('returns nearby places ordered by distance', async () => {
    const response = await apiRequest(
      `/v1/places/nearby?lat=${coords.kejetia.lat}&lng=${coords.kejetia.lng}&radiusM=5000`,
      { token },
    )
    expect(response.status).toBe(200)
    expect(response.body.map((place: any) => place.id)).toEqual([
      places.kejetia.id,
      places.adum.id,
      places.asafo.id,
    ])
    expect(response.body[0].distanceM).toBeLessThan(5)
  })

  it('reverse geocodes the closest place inside the radius', async () => {
    const response = await apiRequest(
      `/v1/places/reverse?lat=${coords.kejetia.lat}&lng=${coords.kejetia.lng}&radiusM=400`,
      { token },
    )
    expect(response.status).toBe(200)
    expect(response.body.place.id).toBe(places.kejetia.id)
    expect(response.body.distanceM).toBeLessThan(5)
  })

  it('returns null when nothing is close enough', async () => {
    const response = await apiRequest('/v1/places/reverse?lat=5.6037&lng=-0.187', { token })
    expect(response.status).toBe(200)
    expect(response.body.place).toBeNull()
  })
})

describe('places: geocode', () => {
  it('requires auth', async () => {
    const response = await apiRequest('/v1/places/geocode?q=Kejetia')
    expect(response.status).toBe(401)
  })

  it('returns a list (empty when Mapbox is unavailable)', async () => {
    const response = await apiRequest('/v1/places/geocode?q=Kejetia', { token })
    expect(response.status).toBe(200)
    expect(Array.isArray(response.body)).toBe(true)
  })
})

describe('places: detail', () => {
  it('returns a place by id', async () => {
    const response = await apiRequest(`/v1/places/${places.kejetia.id}`, { token })
    expect(response.status).toBe(200)
    expect(response.body.name).toBe('Kejetia Market')
    expect(response.body.altNames).toEqual(['Kumasi Central Market'])
  })

  it('returns 404 for unknown or malformed ids', async () => {
    const unknown = await apiRequest(`/v1/places/${crypto.randomUUID()}`, { token })
    expect(unknown.status).toBe(404)
    expect(unknown.body.code).toBe('PLACE_NOT_FOUND')

    const malformed = await apiRequest('/v1/places/not-a-uuid', { token })
    expect(malformed.status).toBe(404)
  })
})
