import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAsAdmin, loginAsRider, resetDatabase } from '../helpers'

let admin: Awaited<ReturnType<typeof loginAsAdmin>>
let rider: Awaited<ReturnType<typeof loginAsRider>>

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
  admin = await loginAsAdmin()
  rider = await loginAsRider()
})

describe('admin endpoints', () => {
  it('creates a phone order and queues an SMS', async () => {
    const response = await apiRequest('/v1/admin/orders', {
      method: 'POST',
      token: admin.token,
      body: {
        phone: '0241234567',
        pickup: { lat: 6.6885, lng: -1.6244, text: 'Kejetia' },
        dropoff: { lat: 6.6833, lng: -1.6122, text: 'Asafo' },
        packageSize: 'small',
        receiverName: 'Ama Mensah',
        receiverPhone: '0247654321',
      },
    })
    expect(response.status).toBe(201)
    expect(response.body.channel).toBe('admin')

    const [job] = await sql<{ task: string }[]>`
      SELECT task FROM jobs WHERE task = 'notify.sms' ORDER BY id DESC LIMIT 1
    `
    expect(job?.task).toBe('notify.sms')
  })

  it('lists riders and suspends them', async () => {
    const list = await apiRequest('/v1/admin/riders', { token: admin.token })
    expect(list.status).toBe(200)
    expect(list.body.length).toBeGreaterThan(0)

    const suspended = await apiRequest(`/v1/admin/riders/${rider.user.id}/suspend`, {
      method: 'POST',
      token: admin.token,
      body: {},
    })
    expect(suspended.status).toBe(200)
    expect(suspended.body.status).toBe('suspended')
  })

  it('returns operational stats', async () => {
    const response = await apiRequest('/v1/admin/stats', { token: admin.token })
    expect(response.status).toBe(200)
    expect(response.body.orders).toHaveProperty('searching')
    expect(response.body.jobs).toHaveProperty('due')
  })
})
