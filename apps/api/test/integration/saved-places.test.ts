import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, resetDatabase } from '../helpers'

const placeId = crypto.randomUUID()
const placePoint = { lat: 6.6885, lng: -1.6244 }

let token = ''
let userId = ''

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  const session = await loginAs()
  token = session.token
  userId = session.user.id
  await sql`
    INSERT INTO places (id, name, point, source)
    VALUES (
      ${placeId},
      'Kejetia Market',
      ST_SetSRID(ST_MakePoint(${placePoint.lng}, ${placePoint.lat}), 4326)::geography,
      'osm'
    )
  `
})

describe('saved places: create and list', () => {
  it('requires auth', async () => {
    const response = await apiRequest('/v1/me/saved-places')
    expect(response.status).toBe(401)
  })

  it('saves a known place using its canonical name', async () => {
    const created = await apiRequest('/v1/me/saved-places', {
      method: 'POST',
      token,
      body: { label: 'Home', placeId, landmark: 'Blue gate' },
    })
    expect(created.status).toBe(201)
    expect(created.body.label).toBe('Home')
    expect(created.body.addressText).toBe('Kejetia Market')
    expect(created.body.landmark).toBe('Blue gate')
    expect(created.body.lat).toBeCloseTo(placePoint.lat, 5)

    const list = await apiRequest('/v1/me/saved-places', { token })
    expect(list.status).toBe(200)
    expect(list.body).toHaveLength(1)
    expect(list.body[0].id).toBe(created.body.id)
  })

  it('saves a pinned point with an address', async () => {
    const created = await apiRequest('/v1/me/saved-places', {
      method: 'POST',
      token,
      body: {
        label: 'Office',
        lat: 6.6833,
        lng: -1.6122,
        addressText: 'Asafo, Kumasi',
      },
    })
    expect(created.status).toBe(201)
    expect(created.body.addressText).toBe('Asafo, Kumasi')
  })

  it('rejects a point without coordinates and an unknown place', async () => {
    const missing = await apiRequest('/v1/me/saved-places', {
      method: 'POST',
      token,
      body: { label: 'Nowhere' },
    })
    expect(missing.status).toBe(422)

    const unknown = await apiRequest('/v1/me/saved-places', {
      method: 'POST',
      token,
      body: { label: 'Nowhere', placeId: crypto.randomUUID() },
    })
    expect(unknown.status).toBe(404)
  })

  it('enforces the saved place limit', async () => {
    for (let i = 0; i < 20; i += 1) {
      await sql`
        INSERT INTO saved_places (id, user_id, label, point, address_text)
        VALUES (
          ${crypto.randomUUID()},
          ${userId},
          ${`Place ${i}`},
          ST_SetSRID(ST_MakePoint(${placePoint.lng}, ${placePoint.lat}), 4326)::geography,
          'Kumasi'
        )
      `
    }

    const response = await apiRequest('/v1/me/saved-places', {
      method: 'POST',
      token,
      body: { label: 'One too many', placeId },
    })
    expect(response.status).toBe(409)
    expect(response.body.code).toBe('SAVED_PLACE_LIMIT_REACHED')
  })
})

describe('saved places: update, use and delete', () => {
  async function createSavedPlace(): Promise<any> {
    const response = await apiRequest('/v1/me/saved-places', {
      method: 'POST',
      token,
      body: { label: 'Home', placeId },
    })
    expect(response.status).toBe(201)
    return response.body
  }

  it('updates label, landmark and coordinates', async () => {
    const saved = await createSavedPlace()
    const response = await apiRequest(`/v1/me/saved-places/${saved.id}`, {
      method: 'PATCH',
      token,
      body: { label: 'Mum', landmark: null, lat: 6.7, lng: -1.61 },
    })
    expect(response.status).toBe(200)
    expect(response.body.label).toBe('Mum')
    expect(response.body.landmark).toBeNull()
    expect(response.body.lat).toBeCloseTo(6.7, 5)
    expect(response.body.lng).toBeCloseTo(-1.61, 5)
  })

  it('marks a saved place as used', async () => {
    const saved = await createSavedPlace()
    await sql`UPDATE saved_places SET last_used_at = now() - interval '1 day' WHERE id = ${saved.id}`

    const used = await apiRequest(`/v1/me/saved-places/${saved.id}/use`, {
      method: 'POST',
      token,
    })
    expect(used.status).toBe(204)

    const [row] = await sql<{ last_used_at: Date | string }[]>`
      SELECT last_used_at FROM saved_places WHERE id = ${saved.id}
    `
    expect(Date.now() - new Date(row!.last_used_at).getTime()).toBeLessThan(5_000)
  })

  it('deletes a saved place', async () => {
    const saved = await createSavedPlace()
    const deleted = await apiRequest(`/v1/me/saved-places/${saved.id}`, {
      method: 'DELETE',
      token,
    })
    expect(deleted.status).toBe(204)

    const list = await apiRequest('/v1/me/saved-places', { token })
    expect(list.body).toHaveLength(0)
  })

  it('does not expose another user saved places', async () => {
    const saved = await createSavedPlace()
    const other = await loginAs()

    const list = await apiRequest('/v1/me/saved-places', { token: other.token })
    expect(list.body).toHaveLength(0)

    const updated = await apiRequest(`/v1/me/saved-places/${saved.id}`, {
      method: 'PATCH',
      token: other.token,
      body: { label: 'Stolen' },
    })
    expect(updated.status).toBe(404)

    const deleted = await apiRequest(`/v1/me/saved-places/${saved.id}`, {
      method: 'DELETE',
      token: other.token,
    })
    expect(deleted.status).toBe(404)

    const used = await apiRequest(`/v1/me/saved-places/${saved.id}/use`, {
      method: 'POST',
      token: other.token,
    })
    expect(used.status).toBe(404)
  })
})
