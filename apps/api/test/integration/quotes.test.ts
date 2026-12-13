import { beforeEach, describe, expect, it } from 'bun:test'
import {
  calculatePriceBand,
  DEFAULT_FEE_TIERS,
  DEFAULT_PRICING,
  KUMASI_CENTER,
} from '@orida/shared'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { getFeeTiers } from '../../src/modules/quotes/fee-config'
import { apiRequest, loginAs, resetDatabase } from '../helpers'

const placeId = crypto.randomUUID()
const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

let token = ''

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  token = (await loginAs()).token
  await sql`
    INSERT INTO places (id, name, point, source)
    VALUES (
      ${placeId},
      'Kejetia Market',
      ST_SetSRID(ST_MakePoint(${kejetia.lng}, ${kejetia.lat}), 4326)::geography,
      'osm'
    )
  `
})

function quoteBody(overrides: Record<string, unknown> = {}) {
  return {
    pickup: { lat: kejetia.lat, lng: kejetia.lng, text: 'Kejetia' },
    dropoff: { lat: asafo.lat, lng: asafo.lng, text: 'Asafo' },
    packageSize: 'small',
    ...overrides,
  }
}

describe('quotes: pricing', () => {
  it('requires auth', async () => {
    const response = await apiRequest('/v1/quotes', { method: 'POST', body: quoteBody() })
    expect(response.status).toBe(401)
  })

  it('quotes a distance-based price band with default pricing', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody(),
    })
    expect(response.status).toBe(200)
    expect(response.body.distanceM).toBeGreaterThan(1_000)
    expect(response.body.distanceM).toBeLessThan(2_000)
    expect(response.body.packageSize).toBe('small')

    const expected = calculatePriceBand(response.body.distanceM, DEFAULT_PRICING)
    expect(response.body.price).toEqual({
      min: expected.min,
      max: expected.max,
      suggested: expected.suggested,
      currency: 'GHS',
    })
    expect(response.body.price.min).toBeLessThan(response.body.price.max)
  })

  it('resolves a place id as a quote point', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({
        pickup: { placeId },
        dropoff: { lat: asafo.lat, lng: asafo.lng, text: 'Asafo' },
      }),
    })
    expect(response.status).toBe(200)
    expect(response.body.pickup.placeId).toBe(placeId)
    expect(response.body.pickup.text).toBe('Kejetia Market')
  })

  it('uses the live pricing config and falls back when it is invalid', async () => {
    await sql`
      INSERT INTO app_config (key, value)
      VALUES ('pricing', ${JSON.stringify({ base: 500, perKm: 200, minFactor: 0.8, maxFactor: 1.2 })}::jsonb)
    `

    const custom = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody(),
    })
    expect(custom.status).toBe(200)
    const expected = calculatePriceBand(custom.body.distanceM, {
      base: 500,
      perKm: 200,
      minFactor: 0.8,
      maxFactor: 1.2,
    })
    expect(custom.body.price.suggested).toBe(expected.suggested)

    await sql`
      UPDATE app_config
      SET value = ${JSON.stringify({ base: -1, perKm: 'nope', minFactor: 2, maxFactor: 1 })}::jsonb
      WHERE key = 'pricing'
    `
    const fallback = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody(),
    })
    expect(fallback.status).toBe(200)
    const fallbackExpected = calculatePriceBand(fallback.body.distanceM, DEFAULT_PRICING)
    expect(fallback.body.price.suggested).toBe(fallbackExpected.suggested)
  })

  it('uses configured fee tiers and falls back when they are invalid', async () => {
    await sql`
      INSERT INTO app_config (key, value)
      VALUES ('fees', ${JSON.stringify([{ uptoM: 1000, fee: 50 }])}::jsonb)
    `
    expect(await getFeeTiers()).toEqual([{ uptoM: 1000, fee: 50 }])

    await sql`
      UPDATE app_config SET value = '[]'::jsonb WHERE key = 'fees'
    `
    expect(await getFeeTiers()).toEqual([...DEFAULT_FEE_TIERS])
  })

  it('echoes the package size without adding a surcharge yet', async () => {
    const small = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({ packageSize: 'small' }),
    })
    const large = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({ packageSize: 'large' }),
    })
    expect(large.body.packageSize).toBe('large')
    expect(large.body.price).toEqual(small.body.price)
  })
})

describe('quotes: validation', () => {
  it('rejects points outside the service area', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({ pickup: { lat: 5.6037, lng: -0.187, text: 'Accra' } }),
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('OUTSIDE_SERVICE_AREA')
  })

  it('rejects pickup and dropoff that are too close', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({ dropoff: { lat: kejetia.lat, lng: kejetia.lng, text: 'Same' } }),
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('QUOTE_DISTANCE_INVALID')
  })

  it('rejects a delivery longer than the quote limit', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({
        pickup: { lat: KUMASI_CENTER.lat + 0.26, lng: KUMASI_CENTER.lng, text: 'North edge' },
        dropoff: { lat: KUMASI_CENTER.lat - 0.26, lng: KUMASI_CENTER.lng, text: 'South edge' },
      }),
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('QUOTE_DISTANCE_INVALID')
  })

  it('returns 404 for an unknown place id', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({ pickup: { placeId: crypto.randomUUID() } }),
    })
    expect(response.status).toBe(404)
  })

  it('requires coordinates on pinned points', async () => {
    const response = await apiRequest('/v1/quotes', {
      method: 'POST',
      token,
      body: quoteBody({ pickup: { text: 'Nowhere' } }),
    })
    expect(response.status).toBe(422)
  })
})
