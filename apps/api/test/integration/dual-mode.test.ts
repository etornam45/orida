import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAs, loginAsAdmin, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

function orderBody() {
  return {
    pickup: { ...kejetia, text: 'Kejetia' },
    dropoff: { ...asafo, text: 'Asafo' },
    packageSize: 'small' as const,
    receiverName: 'Ama Mensah',
    receiverPhone: '0241234567',
  }
}

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
})

describe('account model', () => {
  it('keeps the customer role after applying and still allows a sent order', async () => {
    const user = await loginAs()
    const before = await apiRequest('/v1/me', { token: user.token })
    expect(before.status).toBe(200)
    expect(before.body.role).toBe('customer')
    expect(before.body.rider).toBeNull()

    const applied = await apiRequest('/v1/rider/apply', {
      method: 'POST',
      token: user.token,
      body: { fullName: 'Ama Rider', vehicle: { plateNo: 'GT-1234-26' } },
    })
    expect(applied.status).toBe(200)
    expect(applied.body.profile.status).toBe('pending')

    const me = await apiRequest('/v1/me', { token: user.token })
    expect(me.body.role).toBe('customer')
    expect(me.body.rider).toEqual({ status: 'pending', isOnline: false })

    const [row] = await sql<{ role: string }[]>`
      SELECT role FROM users WHERE id = ${user.user.id}
    `
    expect(row?.role).toBe('customer')

    const created = await apiRequest('/v1/orders', {
      method: 'POST',
      token: user.token,
      body: orderBody(),
    })
    expect(created.status).toBe(201)
    expect(created.body.customerId).toBe(user.user.id)
  })

  it('returns an approved rider summary without changing role', async () => {
    const rider = await loginAsRider()
    expect(rider.user.role).toBe('customer')

    const me = await apiRequest('/v1/me', { token: rider.token })
    expect(me.status).toBe(200)
    expect(me.body.role).toBe('customer')
    expect(me.body.rider).toEqual({ status: 'approved', isOnline: true })
  })

  it('lets a pre-migration rider token send, cancel, and raise a price', async () => {
    const session = await loginAs()
    await sql`UPDATE users SET role = 'rider'::user_role WHERE id = ${session.user.id}`
    const refreshed = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: session.refreshToken },
    })
    expect(refreshed.status).toBe(200)
    const token = refreshed.body.tokens.accessToken as string

    const created = await apiRequest('/v1/orders', {
      method: 'POST',
      token,
      body: orderBody(),
    })
    expect(created.status).toBe(201)

    const raised = await apiRequest(`/v1/orders/${created.body.id}/raise-price`, {
      method: 'POST',
      token,
      body: { price: created.body.price.max },
    })
    expect(raised.status).toBe(200)

    const cancelled = await apiRequest(`/v1/orders/${created.body.id}/cancel`, {
      method: 'POST',
      token,
      body: { reason: 'Changed my mind' },
    })
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.status).toBe('cancelled')
  })

  it('lets an admin send an order and apply as a rider', async () => {
    const admin = await loginAsAdmin()

    const created = await apiRequest('/v1/orders', {
      method: 'POST',
      token: admin.token,
      body: orderBody(),
    })
    expect(created.status).toBe(201)
    expect(created.body.customerId).toBe(admin.user.id)

    const applied = await apiRequest('/v1/rider/apply', {
      method: 'POST',
      token: admin.token,
      body: { fullName: 'Admin Rider', vehicle: { plateNo: 'GT-9999-26' } },
    })
    expect(applied.status).toBe(200)
    expect(applied.body.profile.status).toBe('pending')

    const me = await apiRequest('/v1/me', { token: admin.token })
    expect(me.body.role).toBe('admin')
    expect(me.body.rider).toEqual({ status: 'pending', isOnline: false })
  })
})

describe('same-person rules', () => {
  it('cannot offer on or see its own order, and can offer on someone else', async () => {
    const rider = await loginAsRider()
    const sender = await loginAs()

    const own = await apiRequest('/v1/orders', {
      method: 'POST',
      token: rider.token,
      body: orderBody(),
    })
    expect(own.status).toBe(201)

    const other = await apiRequest('/v1/orders', {
      method: 'POST',
      token: sender.token,
      body: orderBody(),
    })
    expect(other.status).toBe(201)

    const selfOffer = await apiRequest(`/v1/orders/${own.body.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(selfOffer.status).toBe(403)
    expect(selfOffer.body.code).toBe('FORBIDDEN')

    const available = await apiRequest('/v1/rider/orders/available', { token: rider.token })
    expect(available.status).toBe(200)
    expect(available.body.map((order: { id: string }) => order.id)).toEqual([other.body.id])

    const offer = await apiRequest(`/v1/orders/${other.body.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(offer.status).toBe(201)
  })

  it('cannot create a sent order while a job is confirmed or in transit', async () => {
    const sender = await loginAs()
    const rider = await loginAsRider()

    const created = await apiRequest('/v1/orders', {
      method: 'POST',
      token: sender.token,
      body: orderBody(),
    })
    expect(created.status).toBe(201)

    const offer = await apiRequest(`/v1/orders/${created.body.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(offer.status).toBe(201)

    const accepted = await apiRequest(
      `/v1/orders/${created.body.id}/offers/${offer.body.id}/accept`,
      {
        method: 'POST',
        token: sender.token,
      },
    )
    expect(accepted.status).toBe(200)

    const blocked = await apiRequest('/v1/orders', {
      method: 'POST',
      token: rider.token,
      body: orderBody(),
    })
    expect(blocked.status).toBe(409)
    expect(blocked.body.code).toBe('RIDER_BUSY')
  })

  it('cannot go online while an order is active as the customer', async () => {
    const rider = await loginAsRider()
    const offline = await apiRequest('/v1/rider/presence', {
      method: 'PUT',
      token: rider.token,
      body: { online: false },
    })
    expect(offline.status).toBe(200)
    expect(offline.body.online).toBe(false)

    const created = await apiRequest('/v1/orders', {
      method: 'POST',
      token: rider.token,
      body: orderBody(),
    })
    expect(created.status).toBe(201)

    const online = await apiRequest('/v1/rider/presence', {
      method: 'PUT',
      token: rider.token,
      body: { online: true, lat: kejetia.lat, lng: kejetia.lng },
    })
    expect(online.status).toBe(409)
    expect(online.body.code).toBe('CUSTOMER_ORDER_ACTIVE')

    const me = await apiRequest('/v1/me', { token: rider.token })
    expect(me.body.rider).toEqual({ status: 'approved', isOnline: false })
  })

  it('lists sent orders by default and jobs when scope=jobs', async () => {
    const rider = await loginAsRider()
    const sender = await loginAs()

    const sent = await apiRequest('/v1/orders', {
      method: 'POST',
      token: rider.token,
      body: orderBody(),
    })
    expect(sent.status).toBe(201)

    const job = await apiRequest('/v1/orders', {
      method: 'POST',
      token: sender.token,
      body: orderBody(),
    })
    expect(job.status).toBe(201)

    const offer = await apiRequest(`/v1/orders/${job.body.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(offer.status).toBe(201)
    const accepted = await apiRequest(`/v1/orders/${job.body.id}/offers/${offer.body.id}/accept`, {
      method: 'POST',
      token: sender.token,
    })
    expect(accepted.status).toBe(200)

    const defaultList = await apiRequest('/v1/me/orders', { token: rider.token })
    expect(defaultList.status).toBe(200)
    expect(defaultList.body.map((order: { id: string }) => order.id)).toEqual([sent.body.id])

    const sentList = await apiRequest('/v1/me/orders?scope=sent', { token: rider.token })
    expect(sentList.body.map((order: { id: string }) => order.id)).toEqual([sent.body.id])

    const jobs = await apiRequest('/v1/me/orders?scope=jobs', { token: rider.token })
    expect(jobs.body.map((order: { id: string }) => order.id)).toEqual([job.body.id])
    expect(jobs.body[0].status).toBe('confirmed')
  })
})
