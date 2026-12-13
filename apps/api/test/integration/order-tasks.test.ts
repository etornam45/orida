import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import type { TaskCtx } from '../../src/queue/types'
import { TASKS } from '../../src/tasks'
import { apiRequest, loginAs, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

const ctx: TaskCtx = {
  jobId: 1,
  attempt: 1,
  signal: new AbortController().signal,
}

let customer: Awaited<ReturnType<typeof loginAs>>
let rider: Awaited<ReturnType<typeof loginAsRider>>
let order: any
let offer: any

async function setupOrderWithOffer(): Promise<void> {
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

  const createdOffer = await apiRequest(`/v1/orders/${order.id}/offers`, {
    method: 'POST',
    token: rider.token,
    body: { price: 500, etaMinutes: 20 },
  })
  expect(createdOffer.status).toBe(201)
  offer = createdOffer.body
}

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  await setupOrderWithOffer()
})

describe('order expiry task', () => {
  it('expires an overdue searching order and its pending offers', async () => {
    await sql`
      UPDATE orders
      SET search_expires_at = now() - interval '1 second'
      WHERE id = ${order.id}
    `

    await TASKS['order.expire']!.run({ orderId: order.id }, ctx)

    const [orderRow] = await sql<{ status: string }[]>`
      SELECT status FROM orders WHERE id = ${order.id}
    `
    const [offerRow] = await sql<{ status: string }[]>`
      SELECT status FROM offers WHERE id = ${offer.id}
    `
    const [eventRow] = await sql<{ type: string }[]>`
      SELECT type FROM order_events WHERE order_id = ${order.id} ORDER BY id DESC LIMIT 1
    `
    expect(orderRow!.status).toBe('expired')
    expect(offerRow!.status).toBe('expired')
    expect(eventRow!.type).toBe('order.expired')
  })

  it('does nothing before the search deadline or after confirmation', async () => {
    await TASKS['order.expire']!.run({ orderId: order.id }, ctx)

    const [before] = await sql<{ status: string }[]>`
      SELECT status FROM orders WHERE id = ${order.id}
    `
    expect(before!.status).toBe('searching')

    const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${offer.id}/accept`, {
      method: 'POST',
      token: customer.token,
    })
    expect(accepted.status).toBe(200)

    await sql`
      UPDATE orders
      SET search_expires_at = now() - interval '1 second'
      WHERE id = ${order.id}
    `
    await TASKS['order.expire']!.run({ orderId: order.id }, ctx)

    const [after] = await sql<{ status: string }[]>`
      SELECT status FROM orders WHERE id = ${order.id}
    `
    expect(after!.status).toBe('confirmed')
  })
})

describe('offer expiry task', () => {
  it('expires an overdue pending offer', async () => {
    await sql`
      UPDATE offers
      SET expires_at = now() - interval '1 second'
      WHERE id = ${offer.id}
    `

    await TASKS['offer.expire']!.run({ offerId: offer.id }, ctx)

    const [row] = await sql<{ status: string }[]>`
      SELECT status FROM offers WHERE id = ${offer.id}
    `
    const [eventRow] = await sql<{ type: string }[]>`
      SELECT type FROM order_events WHERE order_id = ${order.id} ORDER BY id DESC LIMIT 1
    `
    expect(row!.status).toBe('expired')
    expect(eventRow!.type).toBe('offer.expired')

    const accepted = await apiRequest(`/v1/orders/${order.id}/offers/${offer.id}/accept`, {
      method: 'POST',
      token: customer.token,
    })
    expect(accepted.status).toBe(409)
    expect(accepted.body.code).toBe('OFFER_NOT_PENDING')
  })

  it('ignores an offer that is not due and invalid payloads', async () => {
    await TASKS['offer.expire']!.run({ offerId: offer.id }, ctx)
    await TASKS['offer.expire']!.run({}, ctx)
    await TASKS['order.expire']!.run({ orderId: 'not-a-uuid' }, ctx)

    const [row] = await sql<{ status: string }[]>`
      SELECT status FROM offers WHERE id = ${offer.id}
    `
    expect(row!.status).toBe('pending')
  })
})
