import { beforeEach, describe, expect, it } from 'bun:test'
import { feeForDistance } from '@orida/shared'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

let session: Awaited<ReturnType<typeof loginAs>>

function orderBody(overrides: Record<string, unknown> = {}) {
  return {
    pickup: { ...kejetia, text: 'Kejetia' },
    dropoff: { ...asafo, text: 'Asafo' },
    packageSize: 'small',
    receiverName: 'Ama Mensah',
    receiverPhone: '0241234567',
    ...overrides,
  }
}

async function createOrder(overrides: Record<string, unknown> = {}): Promise<any> {
  const response = await apiRequest('/v1/orders', {
    method: 'POST',
    token: session.token,
    body: orderBody(overrides),
  })
  expect(response.status).toBe(201)
  return response.body
}

async function createRiderOffer(orderId: string, riderToken: string, price = 500): Promise<any> {
  const response = await apiRequest(`/v1/orders/${orderId}/offers`, {
    method: 'POST',
    token: riderToken,
    body: { price, etaMinutes: 20 },
  })
  expect(response.status).toBe(201)
  return response.body
}

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  session = await loginAs()
})

describe('orders: create', () => {
  it('requires authentication', async () => {
    const response = await apiRequest('/v1/orders', { method: 'POST', body: orderBody() })
    expect(response.status).toBe(401)
  })

  it('creates a searching order with a server-priced band and delivery code', async () => {
    const order = await createOrder()

    expect(order.status).toBe('searching')
    expect(order.pickupText).toBe('Kejetia')
    expect(order.dropoffText).toBe('Asafo')
    expect(order.distanceM).toBeGreaterThan(1_000)
    expect(order.price.min).toBeLessThanOrEqual(order.price.proposed)
    expect(order.price.max).toBeGreaterThanOrEqual(order.price.proposed)
    expect(order.deliveryCode).toMatch(/^\d{6}$/)
    expect(order.pickupContact).toBe(session.phone)
    expect(order.receiverPhone).toBe('+233241234567')

    const [row] = await sql<{ delivery_otp_hash: string; short_code: string }[]>`
      SELECT delivery_otp_hash, short_code FROM orders WHERE id = ${order.id}
    `
    expect(row!.short_code).toBe(order.shortCode)
    expect(row!.delivery_otp_hash).not.toBe(order.deliveryCode)
    expect(row!.delivery_otp_hash).toStartWith('$argon2')

    const [job] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM jobs WHERE job_key = ${`order-expire:${order.id}`}
    `
    expect(Number(job!.count)).toBe(1)

    const [event] = await sql<{ type: string }[]>`
      SELECT type FROM order_events WHERE order_id = ${order.id} ORDER BY id LIMIT 1
    `
    expect(event!.type).toBe('order.created')
  })

  it('accepts a proposed price inside the band and rejects one outside it', async () => {
    const quote = await apiRequest('/v1/quotes', {
      method: 'POST',
      token: session.token,
      body: orderBody(),
    })
    expect(quote.status).toBe(200)

    const accepted = await createOrder({ proposedPrice: quote.body.price.min })
    expect(accepted.price.proposed).toBe(quote.body.price.min)

    const low = await apiRequest('/v1/orders', {
      method: 'POST',
      token: session.token,
      body: orderBody({ proposedPrice: quote.body.price.min - 1 }),
    })
    expect(low.status).toBe(422)
    expect(low.body.code).toBe('ORDER_PRICE_OUT_OF_RANGE')

    const high = await apiRequest('/v1/orders', {
      method: 'POST',
      token: session.token,
      body: orderBody({ proposedPrice: quote.body.price.max + 1 }),
    })
    expect(high.status).toBe(422)
    expect(high.body.code).toBe('ORDER_PRICE_OUT_OF_RANGE')
  })

  it('validates receiver and pickup phone numbers', async () => {
    const response = await apiRequest('/v1/orders', {
      method: 'POST',
      token: session.token,
      body: orderBody({ receiverPhone: '123456' }),
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('INVALID_PHONE')

    const pickup = await apiRequest('/v1/orders', {
      method: 'POST',
      token: session.token,
      body: orderBody({ pickupContact: 'not-a-phone' }),
    })
    expect(pickup.status).toBe(422)
    expect(pickup.body.code).toBe('INVALID_PHONE')
  })
})

describe('orders: access and listing', () => {
  it('allows only the customer or assigned rider to read an order', async () => {
    const order = await createOrder()

    const own = await apiRequest(`/v1/orders/${order.id}`, { token: session.token })
    expect(own.status).toBe(200)
    expect(own.body.id).toBe(order.id)
    expect(own.body.deliveryCode).toBeUndefined()

    const other = await loginAs()
    const denied = await apiRequest(`/v1/orders/${order.id}`, { token: other.token })
    expect(denied.status).toBe(404)

    const invalid = await apiRequest('/v1/orders/not-a-uuid', { token: session.token })
    expect(invalid.status).toBe(404)
    expect(invalid.body.code).toBe('ORDER_NOT_FOUND')
  })

  it('lists the customer orders and filters by status', async () => {
    const first = await createOrder()
    const cancelledResponse = await apiRequest(`/v1/orders/${first.id}/cancel`, {
      method: 'POST',
      token: session.token,
      body: { reason: 'Changed my mind' },
    })
    expect(cancelledResponse.status).toBe(200)

    const second = await createOrder()

    const list = await apiRequest('/v1/me/orders', { token: session.token })
    expect(list.status).toBe(200)
    expect(list.body).toHaveLength(2)

    const searching = await apiRequest('/v1/me/orders?status=searching', {
      token: session.token,
    })
    expect(searching.body).toHaveLength(1)
    expect(searching.body[0].id).toBe(second.id)

    const cancelled = await apiRequest('/v1/me/orders?status=cancelled', {
      token: session.token,
    })
    expect(cancelled.body).toHaveLength(1)
    expect(cancelled.body[0].id).toBe(first.id)
  })

  it('rejects a second active order', async () => {
    await createOrder()
    const response = await apiRequest('/v1/orders', {
      method: 'POST',
      token: session.token,
      body: orderBody(),
    })
    expect(response.status).toBe(409)
    expect(response.body.code).toBe('ORDER_ACTIVE_LIMIT_REACHED')
  })

  it('cancels a searching order, closes pending offers, and cancels jobs', async () => {
    const order = await createOrder()
    const rider = await loginAsRider()
    const offer = await createRiderOffer(order.id, rider.token)

    const cancelled = await apiRequest(`/v1/orders/${order.id}/cancel`, {
      method: 'POST',
      token: session.token,
      body: { reason: 'No longer needed' },
    })
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.status).toBe('cancelled')
    expect(cancelled.body.cancelReason).toBe('No longer needed')

    const [offerRow] = await sql<{ status: string }[]>`
      SELECT status FROM offers WHERE id = ${offer.id}
    `
    expect(offerRow!.status).toBe('rejected')

    const [jobs] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count
      FROM jobs
      WHERE job_key IN (${`order-expire:${order.id}`}, ${`offer-expire:${offer.id}`})
    `
    expect(Number(jobs!.count)).toBe(0)

    const again = await apiRequest(`/v1/orders/${order.id}/cancel`, {
      method: 'POST',
      token: session.token,
      body: {},
    })
    expect(again.status).toBe(409)
    expect(again.body.code).toBe('ORDER_CANCEL_NOT_ALLOWED')
  })

  it('rotates the delivery code and invalidates the old one', async () => {
    const order = await createOrder()
    const rotated = await apiRequest(`/v1/orders/${order.id}/delivery-code`, {
      method: 'POST',
      token: session.token,
    })
    expect(rotated.status).toBe(200)
    expect(rotated.body.deliveryCode).toMatch(/^\d{6}$/)
    expect(rotated.body.deliveryCode).not.toBe(order.deliveryCode)

    const other = await loginAs()
    const denied = await apiRequest(`/v1/orders/${order.id}/delivery-code`, {
      method: 'POST',
      token: other.token,
    })
    expect(denied.status).toBe(404)
  })
})

describe('orders: rider discovery', () => {
  it('requires an approved rider and returns redacted nearby orders', async () => {
    const order = await createOrder()
    const unapproved = await loginAsRider(undefined, { approved: false })

    const denied = await apiRequest('/v1/rider/orders/available', {
      token: unapproved.token,
    })
    expect(denied.status).toBe(403)
    expect(denied.body.code).toBe('RIDER_NOT_APPROVED')

    const rider = await loginAsRider()
    const feed = await apiRequest('/v1/rider/orders/available', {
      token: rider.token,
    })
    expect(feed.status).toBe(200)
    expect(feed.body).toHaveLength(1)
    expect(feed.body[0].id).toBe(order.id)
    expect(feed.body[0].pickupDistanceM).toBeLessThan(100)
    expect(feed.body[0].hasPendingOffer).toBe(false)
    expect(feed.body[0].pendingOfferId).toBeNull()
    expect(feed.body[0].receiverPhone).toBeUndefined()
    expect(feed.body[0].deliveryCode).toBeUndefined()

    const offer = await createRiderOffer(order.id, rider.token)
    const withOffer = await apiRequest('/v1/rider/orders/available', {
      token: rider.token,
    })
    expect(withOffer.body[0].hasPendingOffer).toBe(true)
    expect(withOffer.body[0].pendingOfferId).toBe(offer.id)
  })

  it('filters by discovery radius and rejects a missing location', async () => {
    await createOrder()
    const rider = await loginAsRider()

    const far = await apiRequest('/v1/rider/orders/available?lat=6.9&lng=-1.9&radiusM=1000', {
      token: rider.token,
    })
    expect(far.status).toBe(200)
    expect(far.body).toHaveLength(0)

    const noLocation = await loginAsRider(undefined, { withLocation: false })
    const response = await apiRequest('/v1/rider/orders/available', {
      token: noLocation.token,
    })
    expect(response.status).toBe(422)
  })
})

describe('orders: pricing contract', () => {
  it('sets the platform fee from the distance band when an offer is accepted', async () => {
    const order = await createOrder()
    const rider = await loginAsRider()
    const offer = await createRiderOffer(order.id, rider.token)

    const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${offer.id}/accept`, {
      method: 'POST',
      token: session.token,
    })
    expect(accepted.status).toBe(200)
    expect(accepted.body.order.platformFee).toBe(feeForDistance(accepted.body.order.distanceM))
    expect(accepted.body.order.agreedPrice).toBeUndefined()
    expect(accepted.body.order.price.agreed).toBe(500)
  })
})
