import { beforeEach, describe, expect, it } from 'bun:test'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, loginAsAdmin, loginAsRider, resetDatabase } from '../helpers'

let rider: Awaited<ReturnType<typeof loginAsRider>>
let admin: Awaited<ReturnType<typeof loginAsAdmin>>

beforeEach(async () => {
  await resetDatabase()
  await resetRateLimits()
  rider = await loginAsRider()
  admin = await loginAsAdmin()
})

async function wallet(token: string) {
  const response = await apiRequest('/v1/rider/wallet', { token })
  expect(response.status).toBe(200)
  return response.body
}

function topupBody(amount: number, momoNumber = '0241234567') {
  return { amount, network: 'mtn', momoNumber }
}

describe('wallet and topups', () => {
  it('exposes the rider wallet snapshot', async () => {
    const snapshot = await wallet(rider.token)
    expect(snapshot.balance).toBe(5000)
    expect(snapshot.available).toBe(5000)
    expect(snapshot.status).toBe('active')
    expect(snapshot.minOnlineAvailable).toBeGreaterThan(0)
  })

  it('credits a verified dev top-up once per idempotency key', async () => {
    const first = await apiRequest('/v1/rider/wallet/topups', {
      method: 'POST',
      token: rider.token,
      headers: { 'idempotency-key': 'topup-test-key-1' },
      body: topupBody(1000),
    })
    expect(first.status).toBe(202)
    expect(first.body.status).toBe('succeeded')
    expect((await wallet(rider.token)).balance).toBe(6000)

    const replay = await apiRequest('/v1/rider/wallet/topups', {
      method: 'POST',
      token: rider.token,
      headers: { 'idempotency-key': 'topup-test-key-1' },
      body: topupBody(1000),
    })
    expect(replay.status).toBe(202)
    expect(replay.body.topupId).toBe(first.body.topupId)
    expect((await wallet(rider.token)).balance).toBe(6000)

    const changed = await apiRequest('/v1/rider/wallet/topups', {
      method: 'POST',
      token: rider.token,
      headers: { 'idempotency-key': 'topup-test-key-1' },
      body: topupBody(2000),
    })
    expect(changed.status).toBe(409)

    const ledger = await apiRequest('/v1/rider/wallet/ledger', { token: rider.token })
    expect(ledger.status).toBe(200)
    expect(ledger.body.entries.some((entry: any) => entry.type === 'topup')).toBe(true)
  })

  it('requires an idempotency key for top-ups', async () => {
    const response = await apiRequest('/v1/rider/wallet/topups', {
      method: 'POST',
      token: rider.token,
      body: topupBody(1000),
    })
    expect(response.status).toBe(400)
    expect(response.body.code).toBe('IDEMPOTENCY_KEY_REQUIRED')
  })

  it('supports admin cash top-ups, adjustments and credit limits', async () => {
    const cash = await apiRequest(`/v1/admin/riders/${rider.user.id}/wallet/cash-topup`, {
      method: 'POST',
      token: admin.token,
      headers: { 'idempotency-key': 'cash-test-1' },
      body: { amount: 500, reason: 'Cash payment received' },
    })
    expect(cash.status).toBe(200)
    expect(cash.body.wallet.balance).toBe(5500)

    const penalty = await apiRequest(`/v1/admin/riders/${rider.user.id}/wallet/adjust`, {
      method: 'POST',
      token: admin.token,
      body: { type: 'penalty', amount: 100, reason: 'Policy violation' },
    })
    expect(penalty.status).toBe(200)
    expect(penalty.body.wallet.balance).toBe(5400)

    const limit = await apiRequest(`/v1/admin/riders/${rider.user.id}/credit-limit`, {
      method: 'PATCH',
      token: admin.token,
      body: { creditLimit: 1000 },
    })
    expect(limit.status).toBe(200)
    expect((await wallet(rider.token)).available).toBe(6400)
  })
})
