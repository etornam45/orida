import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import {
  apiRequest,
  latestSmsCode,
  loginAs,
  loginAsAdmin,
  loginAsRider,
  resetDatabase,
} from '../helpers'

let admin: Awaited<ReturnType<typeof loginAsAdmin>>
let rider: Awaited<ReturnType<typeof loginAsRider>>

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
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
    expect(list.body.total).toBeGreaterThan(0)
    expect(list.body.rows.length).toBeGreaterThan(0)

    const emptyPage = await apiRequest(`/v1/admin/riders?limit=10&offset=${list.body.total}`, {
      token: admin.token,
    })
    expect(emptyPage.status).toBe(200)
    expect(emptyPage.body.rows).toEqual([])
    expect(emptyPage.body.total).toBe(list.body.total)

    const suspended = await apiRequest(`/v1/admin/riders/${rider.user.id}/suspend`, {
      method: 'POST',
      token: admin.token,
      body: {},
    })
    expect(suspended.status).toBe(200)
    expect(suspended.body.status).toBe('suspended')
  })

  it('shows a rider document for review and records the decision', async () => {
    const added = await apiRequest('/v1/rider/documents', {
      method: 'POST',
      token: rider.token,
      body: { type: 'ghana_card', storageKey: 'uploads/document/rider/card.jpg' },
    })
    expect(added.status).toBe(200)

    const detail = await apiRequest(`/v1/admin/riders/${rider.user.id}`, { token: admin.token })
    expect(detail.status).toBe(200)
    expect(detail.body.documents).toHaveLength(1)
    expect(detail.body.documents[0]).toMatchObject({
      id: added.body.id,
      type: 'ghana_card',
      verified: false,
      kind: 'image',
    })
    expect(detail.body.documents[0].url).toContain('card.jpg')
    expect(detail.body.documents[0].url).toContain('X-Amz-Signature=')
    expect(detail.body.documents[0].storage_key).toBeUndefined()

    const reviewed = await apiRequest(
      `/v1/admin/riders/${rider.user.id}/documents/${added.body.id}`,
      { method: 'POST', token: admin.token, body: { verified: true } },
    )
    expect(reviewed.status).toBe(200)
    expect(reviewed.body.verified).toBe(true)

    const again = await apiRequest(`/v1/admin/riders/${rider.user.id}`, { token: admin.token })
    expect(again.body.documents[0].verified).toBe(true)

    const missing = await apiRequest(`/v1/admin/riders/${rider.user.id}/documents/not-a-document`, {
      method: 'POST',
      token: admin.token,
      body: { verified: true },
    })
    expect(missing.status).toBe(404)
  })

  it('returns a rider with wallet, and an empty vehicle when none is registered', async () => {
    const response = await apiRequest(`/v1/admin/riders/${rider.user.id}`, { token: admin.token })
    expect(response.status).toBe(200)
    expect(response.body.user_id).toBe(rider.user.id)
    expect(response.body.status).toBe('approved')
    expect(response.body.wallet_balance).toBe(5000)
    expect(response.body.vehicle).toBeNull()
    expect(response.body.documents).toEqual([])
    expect(response.body.orders).toEqual([])
    expect(response.body.ledger).toEqual([])
  })

  it('searches the ledger by entry type without a type error', async () => {
    const response = await apiRequest('/v1/admin/ledger?q=commission&limit=10', {
      token: admin.token,
    })
    expect(response.status).toBe(200)
    expect(response.body.rows).toEqual([])
    expect(response.body.total).toBe(0)
  })

  it('cancels an open order with a reason and refuses to cancel it twice', async () => {
    const created = await apiRequest('/v1/admin/orders', {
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
    expect(created.status).toBe(201)

    const noReason = await apiRequest(`/v1/admin/orders/${created.body.id}/cancel`, {
      method: 'POST',
      token: admin.token,
      body: { reason: '' },
    })
    expect(noReason.status).toBeGreaterThanOrEqual(400)

    const cancelled = await apiRequest(`/v1/admin/orders/${created.body.id}/cancel`, {
      method: 'POST',
      token: admin.token,
      body: { reason: 'Customer called to cancel' },
    })
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.status).toBe('cancelled')

    const [row] = await sql<{ status: string; cancel_reason: string; cancelled_by: string }[]>`
      SELECT status::text, cancel_reason, cancelled_by FROM orders WHERE id = ${created.body.id}
    `
    expect(row).toMatchObject({
      status: 'cancelled',
      cancel_reason: 'Customer called to cancel',
      cancelled_by: admin.user.id,
    })

    const again = await apiRequest(`/v1/admin/orders/${created.body.id}/cancel`, {
      method: 'POST',
      token: admin.token,
      body: { reason: 'Customer called to cancel' },
    })
    expect(again.status).toBe(409)
  })

  it('returns operational stats', async () => {
    const response = await apiRequest('/v1/admin/stats', { token: admin.token })
    expect(response.status).toBe(200)
    expect(response.body.orders).toHaveProperty('searching')
    expect(response.body.jobs).toHaveProperty('due')
  })

  it('returns a zero-filled daily series that counts new orders today', async () => {
    const created = await apiRequest('/v1/admin/orders', {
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
    expect(created.status).toBe(201)

    const response = await apiRequest('/v1/admin/stats/series?days=7', { token: admin.token })
    expect(response.status).toBe(200)
    expect(response.body).toHaveLength(7)
    const today = response.body.at(-1)
    expect(today.created).toBeGreaterThanOrEqual(1)
    expect(today).toMatchObject({ delivered: 0, gmv: 0, fees: 0 })
    expect(response.body[0].created).toBe(0)
  })
})

describe('admin users', () => {
  it('lists users with search, role and blocked filters', async () => {
    const customer = await loginAs()

    const all = await apiRequest('/v1/admin/users', { token: admin.token })
    expect(all.status).toBe(200)
    expect(all.body.total).toBe(3)
    const riderRow = all.body.rows.find((row: any) => row.id === rider.user.id)
    expect(riderRow.is_rider).toBe(true)
    expect(all.body.rows.find((row: any) => row.id === customer.user.id).is_rider).toBe(false)

    const admins = await apiRequest('/v1/admin/users?role=admin', { token: admin.token })
    expect(admins.body.rows.map((row: any) => row.id)).toEqual([admin.user.id])

    const local = `0${customer.phone.replace('+233', '')}`
    const found = await apiRequest(`/v1/admin/users?q=${local}`, { token: admin.token })
    expect(found.body.rows.map((row: any) => row.id)).toEqual([customer.user.id])

    const blocked = await apiRequest('/v1/admin/users?blocked=yes', { token: admin.token })
    expect(blocked.body.total).toBe(0)
  })

  it('returns a user with counts and recent orders', async () => {
    const customer = await loginAs()
    const response = await apiRequest(`/v1/admin/users/${customer.user.id}`, {
      token: admin.token,
    })
    expect(response.status).toBe(200)
    expect(response.body.id).toBe(customer.user.id)
    expect(response.body.counts).toEqual({ sent: 0, delivered: 0, cancelled: 0 })
    expect(response.body.orders).toEqual([])

    const missing = await apiRequest('/v1/admin/users/not-a-uuid', { token: admin.token })
    expect(missing.status).toBe(404)
  })

  it('renames a user, changes their role, and refuses to change your own', async () => {
    const customer = await loginAs()
    const renamed = await apiRequest(`/v1/admin/users/${customer.user.id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { fullName: '  Kofi Mensah ', role: 'admin' },
    })
    expect(renamed.status).toBe(200)
    expect(renamed.body).toMatchObject({ full_name: 'Kofi Mensah', role: 'admin' })

    const [live] = await sql<{ revoked_at: Date | null }[]>`
      SELECT revoked_at FROM refresh_tokens WHERE user_id = ${customer.user.id}
    `
    expect(live?.revoked_at).not.toBeNull()

    const self = await apiRequest(`/v1/admin/users/${admin.user.id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { role: 'customer' },
    })
    expect(self.status).toBe(403)
  })

  it('blocks a user, stops sign-in and refresh, and restores them on unblock', async () => {
    const customer = await loginAs()

    const noReason = await apiRequest(`/v1/admin/users/${customer.user.id}/block`, {
      method: 'POST',
      token: admin.token,
      body: { reason: '' },
    })
    expect(noReason.status).toBeGreaterThanOrEqual(400)

    const own = await apiRequest(`/v1/admin/users/${admin.user.id}/block`, {
      method: 'POST',
      token: admin.token,
      body: { reason: 'Testing' },
    })
    expect(own.status).toBe(403)

    const blocked = await apiRequest(`/v1/admin/users/${customer.user.id}/block`, {
      method: 'POST',
      token: admin.token,
      body: { reason: 'Repeated fake orders' },
    })
    expect(blocked.status).toBe(200)
    expect(blocked.body.is_blocked).toBe(true)

    const detail = await apiRequest(`/v1/admin/users/${customer.user.id}`, { token: admin.token })
    expect(detail.body.blocked_reason).toBe('Repeated fake orders')

    const refreshed = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: customer.refreshToken },
    })
    expect(refreshed.status).toBe(401)

    const signIn = async () => {
      await apiRequest('/v1/auth/otp/request', { method: 'POST', body: { phone: customer.phone } })
      return apiRequest('/v1/auth/otp/verify', {
        method: 'POST',
        body: { phone: customer.phone, code: await latestSmsCode(), deviceId: 'test-device' },
      })
    }
    expect((await signIn()).status).toBe(403)

    const unblocked = await apiRequest(`/v1/admin/users/${customer.user.id}/unblock`, {
      method: 'POST',
      token: admin.token,
    })
    expect(unblocked.status).toBe(200)
    expect(unblocked.body.is_blocked).toBe(false)
    expect((await signIn()).status).toBe(200)
  })

  it('creates a user with a custom OTP that verifies without sending SMS', async () => {
    const beforeSms = await sql<{ id: number }[]>`
      SELECT id FROM jobs WHERE task = 'notify.sms'
    `

    const created = await apiRequest('/v1/admin/users', {
      method: 'POST',
      token: admin.token,
      body: {
        phone: '0249988776',
        fullName: 'Admin Created',
        role: 'customer',
        expiresInMinutes: 120,
      },
    })
    expect(created.status).toBe(201)
    expect(created.body.code).toMatch(/^\d{6}$/)
    expect(created.body.id).toBeTruthy()

    const afterCreate = await sql<{ id: number }[]>`
      SELECT id FROM jobs WHERE task = 'notify.sms'
    `
    expect(afterCreate.length).toBe(beforeSms.length)

    const remainingMs = new Date(created.body.expiresAt).getTime() - Date.now()
    expect(remainingMs).toBeGreaterThan(100 * 60 * 1000)
    expect(remainingMs).toBeLessThan(121 * 60 * 1000)

    const verified = await apiRequest('/v1/auth/otp/verify', {
      method: 'POST',
      body: {
        phone: '0249988776',
        code: created.body.code,
        deviceId: 'admin-created-device',
      },
    })
    expect(verified.status).toBe(200)
    expect(verified.body.user.id).toBe(created.body.id)
    expect(verified.body.user.fullName).toBe('Admin Created')
    expect(verified.body.user.signupChannel).toBe('admin')

    const duplicate = await apiRequest('/v1/admin/users', {
      method: 'POST',
      token: admin.token,
      body: { phone: '0249988776', expiresInMinutes: 5 },
    })
    expect(duplicate.status).toBe(422)
  })

  it('issues an OTP for an existing user, texts it, and refuses blocked accounts', async () => {
    const customer = await loginAs()

    const issued = await apiRequest(`/v1/admin/users/${customer.user.id}/otp`, {
      method: 'POST',
      token: admin.token,
      body: { expiresInMinutes: 30 },
    })
    expect(issued.status).toBe(200)
    expect(issued.body).toMatchObject({ id: customer.user.id })
    expect(issued.body.code).toMatch(/^\d{6}$/)

    const sms = await apiRequest(`/v1/admin/users/${customer.user.id}/otp/sms`, {
      method: 'POST',
      token: admin.token,
      body: { code: issued.body.code },
    })
    expect(sms.status).toBe(200)
    expect(sms.body.sent).toBe(true)

    const [job] = await sql<{ payload: { message?: string; to?: string } }[]>`
      SELECT payload FROM jobs WHERE task = 'notify.sms' ORDER BY id DESC LIMIT 1
    `
    expect(job?.payload.to).toBe(customer.phone)
    expect(job?.payload.message).toContain(issued.body.code)
    expect(job?.payload.message).toMatch(/expires in \d+ minutes?/)

    const wrong = await apiRequest(`/v1/admin/users/${customer.user.id}/otp/sms`, {
      method: 'POST',
      token: admin.token,
      body: { code: '000000' },
    })
    expect(wrong.status).toBe(401)

    const verified = await apiRequest('/v1/auth/otp/verify', {
      method: 'POST',
      body: {
        phone: customer.phone,
        code: issued.body.code,
        deviceId: 'admin-otp-device',
      },
    })
    expect(verified.status).toBe(200)

    await apiRequest(`/v1/admin/users/${customer.user.id}/block`, {
      method: 'POST',
      token: admin.token,
      body: { reason: 'Testing OTP block' },
    })

    const blockedOtp = await apiRequest(`/v1/admin/users/${customer.user.id}/otp`, {
      method: 'POST',
      token: admin.token,
      body: { expiresInMinutes: 5 },
    })
    expect(blockedOtp.status).toBe(403)

    const blockedSms = await apiRequest(`/v1/admin/users/${customer.user.id}/otp/sms`, {
      method: 'POST',
      token: admin.token,
      body: { code: issued.body.code },
    })
    expect(blockedSms.status).toBe(403)
  })

  it('lets an admin peek a live OTP after issuing it', async () => {
    const phone = '0248877664'
    const created = await apiRequest('/v1/admin/users', {
      method: 'POST',
      token: admin.token,
      body: {
        phone,
        fullName: 'OTP Peek',
        role: 'customer',
        expiresInMinutes: 30,
      },
    })
    expect(created.status).toBe(201)

    const peeked = await apiRequest(`/v1/admin/users/${created.body.id}/otp`, {
      token: admin.token,
    })
    expect(peeked.status).toBe(200)
    expect(peeked.body.code).toBe(created.body.code)
    expect(peeked.body.expiresAt).toBe(created.body.expiresAt)

    await apiRequest('/v1/auth/otp/verify', {
      method: 'POST',
      body: { phone, code: created.body.code, deviceId: 'peek-otp' },
    })

    const gone = await apiRequest(`/v1/admin/users/${created.body.id}/otp`, {
      token: admin.token,
    })
    expect(gone.status).toBe(200)
    expect(gone.body.code).toBeNull()
    expect(gone.body.expiresAt).toBeNull()
  })

  it('reuses an admin-issued OTP on login request unless resend is true', async () => {
    const phone = '0248877665'
    const created = await apiRequest('/v1/admin/users', {
      method: 'POST',
      token: admin.token,
      body: {
        phone,
        fullName: 'OTP Reuse',
        role: 'customer',
        expiresInMinutes: 30,
      },
    })
    expect(created.status).toBe(201)
    const adminCode = created.body.code as string
    const userId = created.body.id as string
    const [user] = await sql<{ phone_e164: string }[]>`
      SELECT phone_e164 FROM users WHERE id = ${userId}
    `
    const e164 = user!.phone_e164

    const [otpBefore] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM otp_codes WHERE phone_e164 = ${e164}
    `
    const otpCountBefore = Number(otpBefore?.count ?? 0)

    const reused = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone },
    })
    expect(reused.status).toBe(200)
    expect(reused.body.sent).toBe(true)

    const [afterReuse] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM otp_codes WHERE phone_e164 = ${e164}
    `
    expect(Number(afterReuse?.count ?? 0)).toBe(otpCountBefore)
    expect(await latestSmsCode()).toBe(adminCode)

    const verified = await apiRequest('/v1/auth/otp/verify', {
      method: 'POST',
      body: {
        phone,
        code: adminCode,
        deviceId: 'reuse-admin-otp',
      },
    })
    expect(verified.status).toBe(200)

    const reissued = await apiRequest(`/v1/admin/users/${userId}/otp`, {
      method: 'POST',
      token: admin.token,
      body: { expiresInMinutes: 30 },
    })
    expect(reissued.status).toBe(200)
    const previousCode = reissued.body.code as string

    const replaced = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone, resend: true },
    })
    expect(replaced.status).toBe(200)

    const newCode = await latestSmsCode()
    expect(newCode).not.toBe(previousCode)

    const oldRejected = await apiRequest('/v1/auth/otp/verify', {
      method: 'POST',
      body: {
        phone,
        code: previousCode,
        deviceId: 'resend-admin-otp',
      },
    })
    expect(oldRejected.status).toBe(401)

    const newVerified = await apiRequest('/v1/auth/otp/verify', {
      method: 'POST',
      body: {
        phone,
        code: newCode,
        deviceId: 'resend-admin-otp',
      },
    })
    expect(newVerified.status).toBe(200)
  })
})
