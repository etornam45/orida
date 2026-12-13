import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

let customer: Awaited<ReturnType<typeof loginAs>>
let rider: Awaited<ReturnType<typeof loginAsRider>>
let order: any

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  customer = await loginAs()
  rider = await loginAsRider()

  const created = await apiRequest('/v1/orders', {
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
  expect(created.status).toBe(201)
  order = created.body

  const offer = await apiRequest(`/v1/orders/${order.id}/offers`, {
    method: 'POST',
    token: rider.token,
    body: { price: 500, etaMinutes: 20 },
  })
  expect(offer.status).toBe(201)

  const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${offer.body.id}/accept`, {
    method: 'POST',
    token: customer.token,
  })
  expect(accepted.status).toBe(200)
  expect(accepted.body.order.status).toBe('confirmed')
})

describe('order lifecycle: pickup', () => {
  it('lets only the assigned rider pick up a confirmed order', async () => {
    const other = await loginAsRider()
    const denied = await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: other.token,
    })
    expect(denied.status).toBe(404)

    const customerAttempt = await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: customer.token,
    })
    expect(customerAttempt.status).toBe(404)

    const pickedUp = await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
    })
    expect(pickedUp.status).toBe(200)
    expect(pickedUp.body.status).toBe('in_transit')
    expect(pickedUp.body.pickedUpAt).toBeTruthy()

    const again = await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
    })
    expect(again.status).toBe(409)
    expect(again.body.code).toBe('ORDER_STATUS_INVALID')
  })
})

describe('order lifecycle: delivery OTP', () => {
  it('rejects an incorrect code and completes delivery with the correct code', async () => {
    await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
    })

    const wrong = await apiRequest(`/v1/orders/${order.id}/deliver`, {
      method: 'POST',
      token: rider.token,
      body: { deliveryCode: order.deliveryCode === '000000' ? '111111' : '000000' },
    })
    expect(wrong.status).toBe(422)
    expect(wrong.body.code).toBe('DELIVERY_CODE_INVALID')

    const delivered = await apiRequest(`/v1/orders/${order.id}/deliver`, {
      method: 'POST',
      token: rider.token,
      body: { deliveryCode: order.deliveryCode },
    })
    expect(delivered.status).toBe(200)
    expect(delivered.body.status).toBe('delivered')
    expect(delivered.body.deliveredAt).toBeTruthy()

    const [row] = await sql<{ delivery_otp_hash: string | null }[]>`
      SELECT delivery_otp_hash FROM orders WHERE id = ${order.id}
    `
    expect(row!.delivery_otp_hash).toBeNull()

    const [profile] = await sql<{ completed_count: number }[]>`
      SELECT completed_count FROM rider_profiles WHERE user_id = ${rider.user.id}
    `
    expect(profile!.completed_count).toBe(1)

    const completed = await apiRequest(`/v1/orders/${order.id}/complete`, {
      method: 'POST',
      token: customer.token,
    })
    expect(completed.status).toBe(200)
    expect(completed.body.status).toBe('completed')
  })

  it('rotates the code before pickup and invalidates the previous code', async () => {
    const rotated = await apiRequest(`/v1/orders/${order.id}/delivery-code`, {
      method: 'POST',
      token: customer.token,
    })
    expect(rotated.status).toBe(200)
    expect(rotated.body.deliveryCode).toMatch(/^\d{6}$/)
    expect(rotated.body.deliveryCode).not.toBe(order.deliveryCode)

    await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
    })

    const oldCode = await apiRequest(`/v1/orders/${order.id}/deliver`, {
      method: 'POST',
      token: rider.token,
      body: { deliveryCode: order.deliveryCode },
    })
    expect(oldCode.status).toBe(422)

    const newCode = await apiRequest(`/v1/orders/${order.id}/deliver`, {
      method: 'POST',
      token: rider.token,
      body: { deliveryCode: rotated.body.deliveryCode },
    })
    expect(newCode.status).toBe(200)
  })

  it('does not allow code rotation after pickup or delivery before pickup', async () => {
    const early = await apiRequest(`/v1/orders/${order.id}/deliver`, {
      method: 'POST',
      token: rider.token,
      body: { deliveryCode: order.deliveryCode },
    })
    expect(early.status).toBe(409)
    expect(early.body.code).toBe('ORDER_STATUS_INVALID')

    await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
    })

    const rotate = await apiRequest(`/v1/orders/${order.id}/delivery-code`, {
      method: 'POST',
      token: customer.token,
    })
    expect(rotate.status).toBe(409)
    expect(rotate.body.code).toBe('DELIVERY_CODE_NOT_AVAILABLE')
  })
})

describe('order lifecycle: cancellation boundaries', () => {
  it('does not allow cancelling after pickup and only completes delivered orders', async () => {
    const earlyComplete = await apiRequest(`/v1/orders/${order.id}/complete`, {
      method: 'POST',
      token: customer.token,
    })
    expect(earlyComplete.status).toBe(409)
    expect(earlyComplete.body.code).toBe('ORDER_STATUS_INVALID')

    await apiRequest(`/v1/orders/${order.id}/pickup`, {
      method: 'POST',
      token: rider.token,
    })

    const cancel = await apiRequest(`/v1/orders/${order.id}/cancel`, {
      method: 'POST',
      token: customer.token,
      body: { reason: 'Too late' },
    })
    expect(cancel.status).toBe(409)
    expect(cancel.body.code).toBe('ORDER_CANCEL_NOT_ALLOWED')
  })
})
