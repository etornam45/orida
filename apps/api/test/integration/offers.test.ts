import { beforeEach, describe, expect, it } from 'bun:test'
import { feeForDistance } from '@orida/shared'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

let customer: Awaited<ReturnType<typeof loginAs>>
let order: any

function orderBody() {
  return {
    pickup: { ...kejetia, text: 'Kejetia' },
    dropoff: { ...asafo, text: 'Asafo' },
    packageSize: 'small',
    receiverName: 'Ama Mensah',
    receiverPhone: '0241234567',
  }
}

async function createOrder(): Promise<any> {
  const response = await apiRequest('/v1/orders', {
    method: 'POST',
    token: customer.token,
    body: orderBody(),
  })
  expect(response.status).toBe(201)
  return response.body
}

async function createOffer(
  riderToken: string,
  price = 500,
  etaMinutes = 20,
  orderId = order.id,
): Promise<any> {
  const response = await apiRequest(`/v1/orders/${orderId}/offers`, {
    method: 'POST',
    token: riderToken,
    body: { price, etaMinutes },
  })
  expect(response.status).toBe(201)
  return response.body
}

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  customer = await loginAs()
  order = await createOrder()
})

describe('offers: creation', () => {
  it('requires an approved rider', async () => {
    const pending = await loginAsRider(undefined, { approved: false })
    const response = await apiRequest(`/v1/orders/${order.id}/offers`, {
      method: 'POST',
      token: pending.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('RIDER_NOT_APPROVED')
  })

  it('creates a pending offer with rider summary, event, and expiry job', async () => {
    const rider = await loginAsRider()
    const offer = await createOffer(rider.token)

    expect(offer.status).toBe('pending')
    expect(offer.round).toBe(1)
    expect(offer.proposedBy).toBe('rider')
    expect(offer.price).toBe(500)
    expect(offer.rider.id).toBe(rider.user.id)
    expect(offer.rider.fullName).toBe('Test Rider')

    const [event] = await sql<{ type: string }[]>`
      SELECT type FROM order_events WHERE order_id = ${order.id} ORDER BY id DESC LIMIT 1
    `
    expect(event!.type).toBe('offer.created')

    const [job] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM jobs WHERE job_key = ${`offer-expire:${offer.id}`}
    `
    expect(Number(job!.count)).toBe(1)
  })

  it('rejects a duplicate pending offer and validates price and ETA', async () => {
    const rider = await loginAsRider()
    await createOffer(rider.token)

    const duplicate = await apiRequest(`/v1/orders/${order.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 550, etaMinutes: 15 },
    })
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.code).toBe('OFFER_ALREADY_PENDING')

    const rider2 = await loginAsRider()
    const low = await apiRequest(`/v1/orders/${order.id}/offers`, {
      method: 'POST',
      token: rider2.token,
      body: { price: 1, etaMinutes: 20 },
    })
    expect(low.status).toBe(422)
    expect(low.body.code).toBe('OFFER_PRICE_OUT_OF_RANGE')

    const noEta = await apiRequest(`/v1/orders/${order.id}/offers`, {
      method: 'POST',
      token: rider2.token,
      body: { price: 500 },
    })
    expect(noEta.status).toBe(422)
  })

  it('does not accept offers after the order is cancelled', async () => {
    const rider = await loginAsRider()
    await apiRequest(`/v1/orders/${order.id}/cancel`, {
      method: 'POST',
      token: customer.token,
      body: {},
    })

    const response = await apiRequest(`/v1/orders/${order.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(response.status).toBe(409)
    expect(response.body.code).toBe('ORDER_NOT_SEARCHING')
  })
})

describe('offers: listing and permissions', () => {
  it('shows all offers to the customer and only their own to a rider', async () => {
    const rider1 = await loginAsRider()
    const rider2 = await loginAsRider()
    await createOffer(rider1.token, 500)
    await createOffer(rider2.token, 550)

    const customerView = await apiRequest(`/v1/orders/${order.id}/offers`, {
      token: customer.token,
    })
    expect(customerView.status).toBe(200)
    expect(customerView.body).toHaveLength(2)

    const riderView = await apiRequest(`/v1/orders/${order.id}/offers`, {
      token: rider1.token,
    })
    expect(riderView.body).toHaveLength(1)
    expect(riderView.body[0].rider.id).toBe(rider1.user.id)

    const outsider = await loginAs()
    const denied = await apiRequest(`/v1/orders/${order.id}/offers`, {
      token: outsider.token,
    })
    expect(denied.status).toBe(404)
  })

  it('allows only the recipient to accept an offer', async () => {
    const rider1 = await loginAsRider()
    const rider2 = await loginAsRider()
    const offer = await createOffer(rider1.token)

    const response = await apiRequest(`/v1/orders/${order.id}/offers/${offer.id}/accept`, {
      method: 'POST',
      token: rider2.token,
    })
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('FORBIDDEN')
  })
})

describe('offers: acceptance', () => {
  it('assigns the rider, sets the agreed price and fee, rejects competitors, and cancels jobs', async () => {
    const rider1 = await loginAsRider()
    const rider2 = await loginAsRider()
    const winning = await createOffer(rider1.token, 500)
    const losing = await createOffer(rider2.token, 550)

    const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${winning.id}/accept`, {
      method: 'POST',
      token: customer.token,
    })
    expect(accepted.status).toBe(200)
    expect(accepted.body.order.status).toBe('confirmed')
    expect(accepted.body.order.riderId).toBe(rider1.user.id)
    expect(accepted.body.order.price.agreed).toBe(500)
    expect(accepted.body.order.platformFee).toBe(feeForDistance(accepted.body.order.distanceM))
    expect(accepted.body.offer.status).toBe('accepted')

    const offers = await apiRequest(`/v1/orders/${order.id}/offers`, {
      token: customer.token,
    })
    const losingOffer = offers.body.find((item: any) => item.id === losing.id)
    expect(losingOffer.status).toBe('rejected')

    const [orderJob] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM jobs WHERE job_key = ${`order-expire:${order.id}`}
    `
    const [offerJob] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM jobs WHERE job_key = ${`offer-expire:${winning.id}`}
    `
    expect(Number(orderJob!.count)).toBe(0)
    expect(Number(offerJob!.count)).toBe(0)

    const late = await apiRequest(`/v1/orders/${order.id}/offers/${losing.id}/accept`, {
      method: 'POST',
      token: customer.token,
    })
    expect(late.status).toBe(409)
    expect(late.body.code).toBe('ORDER_ALREADY_CONFIRMED')
  })

  it('counters within the round limit and lets the rider accept the counter', async () => {
    const rider = await loginAsRider()
    const offer = await createOffer(rider.token, 600)

    const counter = await apiRequest(`/v1/orders/${order.id}/offers/${offer.id}/counter`, {
      method: 'POST',
      token: customer.token,
      body: { price: 450 },
    })
    expect(counter.status).toBe(201)
    expect(counter.body.parentOfferId).toBe(offer.id)
    expect(counter.body.proposedBy).toBe('customer')
    expect(counter.body.round).toBe(2)
    expect(counter.body.etaMinutes).toBeNull()

    const overLimit = await apiRequest(`/v1/orders/${order.id}/offers/${counter.body.id}/counter`, {
      method: 'POST',
      token: rider.token,
      body: { price: 550, etaMinutes: 20 },
    })
    expect(overLimit.status).toBe(409)
    expect(overLimit.body.code).toBe('OFFER_ROUND_LIMIT_REACHED')

    const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${counter.body.id}/accept`, {
      method: 'POST',
      token: rider.token,
    })
    expect(accepted.status).toBe(200)
    expect(accepted.body.order.status).toBe('confirmed')
    expect(accepted.body.order.price.agreed).toBe(450)
  })

  it('rejects counter prices outside the quote band', async () => {
    const rider = await loginAsRider()
    const offer = await createOffer(rider.token)
    const response = await apiRequest(`/v1/orders/${order.id}/offers/${offer.id}/counter`, {
      method: 'POST',
      token: customer.token,
      body: { price: 1 },
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('OFFER_PRICE_OUT_OF_RANGE')
  })
})

describe('offers: reject and withdraw', () => {
  it('lets the recipient reject and the proposer withdraw', async () => {
    const rider = await loginAsRider()
    const rejectedOffer = await createOffer(rider.token, 500)

    const rejected = await apiRequest(`/v1/orders/${order.id}/offers/${rejectedOffer.id}/reject`, {
      method: 'POST',
      token: customer.token,
    })
    expect(rejected.status).toBe(200)
    expect(rejected.body.status).toBe('rejected')

    const withdrawnOffer = await createOffer(rider.token, 520)
    const customerWithdraw = await apiRequest(
      `/v1/orders/${order.id}/offers/${withdrawnOffer.id}/withdraw`,
      { method: 'POST', token: customer.token },
    )
    expect(customerWithdraw.status).toBe(403)

    const withdrawn = await apiRequest(
      `/v1/orders/${order.id}/offers/${withdrawnOffer.id}/withdraw`,
      { method: 'POST', token: rider.token },
    )
    expect(withdrawn.status).toBe(200)
    expect(withdrawn.body.status).toBe('withdrawn')
  })
})
