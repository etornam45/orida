import { beforeEach, describe, expect, it } from 'bun:test'
import { feeForDistance } from '@orida/shared'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

let customer: Awaited<ReturnType<typeof loginAs>>
let rider: Awaited<ReturnType<typeof loginAsRider>>

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  customer = await loginAs()
  rider = await loginAsRider()
})

async function createOrder(): Promise<any> {
  const response = await apiRequest('/v1/orders', {
    method: 'POST',
    token: customer.token,
    body: {
      pickup: { ...kejetia, text: 'Kejetia' },
      dropoff: { ...asafo, text: 'Asafo' },
      packageSize: 'small',
      receiverName: 'Ama Mensah',
      receiverPhone: '0241234567',
    },
  })
  expect(response.status).toBe(201)
  return response.body
}

async function offer(orderId: string): Promise<any> {
  const response = await apiRequest(`/v1/orders/${orderId}/offers`, {
    method: 'POST',
    token: rider.token,
    body: { price: 500, etaMinutes: 20 },
  })
  expect(response.status).toBe(201)
  return response.body
}

describe('order enhancements', () => {
  it('raises the proposed price and publishes the update', async () => {
    const order = await createOrder()
    const response = await apiRequest(`/v1/orders/${order.id}/raise-price`, {
      method: 'POST',
      token: customer.token,
      body: { price: order.price.max },
    })
    expect(response.status).toBe(200)
    expect(response.body.price.proposed).toBe(order.price.max)

    const [event] = await sql<{ type: string }[]>`
      SELECT type FROM order_events WHERE order_id = ${order.id} AND type = 'order.price_raised'
    `
    expect(event?.type).toBe('order.price_raised')
  })

  it('accepts a fixed-price order, stores photos and accepts rating and dispute', async () => {
    const order = await createOrder()
    await sql`UPDATE orders SET auto_accept = true WHERE id = ${order.id}`

    const accepted = await apiRequest(`/v1/orders/${order.id}/accept`, {
      method: 'POST',
      token: rider.token,
    })
    expect(accepted.status).toBe(200)
    expect(accepted.body.status).toBe('confirmed')
    expect(accepted.body.platformFee).toBe(feeForDistance(order.distanceM))

    const wallet = await apiRequest('/v1/rider/wallet', { token: rider.token })
    expect(wallet.body.balance).toBe(5000 - feeForDistance(order.distanceM))

    const pin = await apiRequest(`/v1/orders/${order.id}/pickup-pin`, {
      method: 'PUT',
      token: rider.token,
      body: { lat: 6.6886, lng: -1.6245 },
    })
    expect(pin.status).toBe(200)

    const pickedUp = await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
      body: { photoKey: 'photos/pickup.jpg' },
    })
    expect(pickedUp.status).toBe(200)
    expect(pickedUp.body.status).toBe('in_transit')

    const delivered = await apiRequest(`/v1/orders/${order.id}/deliver`, {
      method: 'POST',
      token: rider.token,
      body: { otp: order.deliveryCode, photoKey: 'photos/dropoff.jpg' },
    })
    expect(delivered.status).toBe(200)
    expect(delivered.body.status).toBe('delivered')

    const photos = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM order_photos WHERE order_id = ${order.id}
    `
    expect(photos[0]?.count).toBe(2)

    const rating = await apiRequest(`/v1/orders/${order.id}/rating`, {
      method: 'POST',
      token: customer.token,
      body: { stars: 5, comment: 'Great service' },
    })
    expect(rating.status).toBe(200)
    expect(rating.body.stars).toBe(5)

    const dispute = await apiRequest(`/v1/orders/${order.id}/dispute`, {
      method: 'POST',
      token: customer.token,
      body: { reason: 'Package arrived damaged' },
    })
    expect(dispute.status).toBe(200)
    expect(dispute.body.status).toBe('open')
  })

  it('lets the rider cancel a confirmed order without reversing the fee', async () => {
    const order = await createOrder()
    const createdOffer = await offer(order.id)
    const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${createdOffer.id}/accept`, {
      method: 'POST',
      token: customer.token,
    })
    expect(accepted.status).toBe(200)

    const response = await apiRequest(`/v1/orders/${order.id}/rider-cancel`, {
      method: 'POST',
      token: rider.token,
      body: { reason: 'Bike breakdown' },
    })
    expect(response.status).toBe(200)
    expect(response.body.status).toBe('cancelled')

    const wallet = await apiRequest('/v1/rider/wallet', { token: rider.token })
    expect(wallet.body.balance).toBe(5000 - feeForDistance(order.distanceM))

    const [profile] = await sql<{ cancel_count: number }[]>`
      SELECT cancel_count FROM rider_profiles WHERE user_id = ${rider.user.id}
    `
    expect(profile?.cancel_count).toBe(1)
  })
})
