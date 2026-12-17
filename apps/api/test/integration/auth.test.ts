import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { apiRequest, latestSmsCode, resetDatabase, uniquePhone } from '../helpers'

let seed = 1000

function nextPhone(): string {
  seed += 1
  return uniquePhone(seed)
}

async function requestAndCode(phone: string): Promise<string> {
  const response = await apiRequest('/v1/auth/otp/request', {
    method: 'POST',
    body: { phone },
  })
  expect(response.status).toBe(200)
  expect(response.body.sent).toBe(true)
  return latestSmsCode()
}

async function verify(phone: string, code: string) {
  return apiRequest('/v1/auth/otp/verify', {
    method: 'POST',
    body: { phone, code, deviceId: 'test-device' },
  })
}

describe('auth: OTP login', () => {
  beforeEach(async () => {
    await resetDatabase()
    await resetRateLimits()
  })

  it('requests an OTP, enqueues the SMS and verifies it', async () => {
    const phone = nextPhone()
    const code = await requestAndCode(phone)

    const [job] = await sql<{ task: string; priority: number }[]>`
      SELECT task, priority FROM jobs WHERE task = 'notify.sms' ORDER BY id DESC LIMIT 1
    `
    expect(job?.task).toBe('notify.sms')
    expect(job?.priority).toBe(10)

    const { status, body } = await verify(phone, code)
    expect(status).toBe(200)
    expect(body.user.phone).toBe(phone)
    expect(body.user.role).toBe('customer')
    expect(typeof body.tokens.accessToken).toBe('string')
    expect(typeof body.tokens.refreshToken).toBe('string')

    const [otp] = await sql<{ consumed_at: Date | null }[]>`
      SELECT consumed_at FROM otp_codes WHERE phone_e164 = ${phone} ORDER BY created_at DESC LIMIT 1
    `
    expect(otp?.consumed_at).not.toBeNull()
  })

  it('returns the same user when the phone signs in again', async () => {
    const phone = nextPhone()
    const first = await verify(phone, await requestAndCode(phone))
    const second = await verify(phone, await requestAndCode(phone))
    expect(first.body.user.id).toBe(second.body.user.id)
  })

  it('rejects an incorrect code and locks after five attempts', async () => {
    const phone = nextPhone()
    const code = await requestAndCode(phone)
    const wrong = code === '123456' ? '654321' : '123456'

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await verify(phone, wrong)
      expect(response.status).toBe(401)
      expect(response.body.code).toBe('INVALID_OTP')
    }

    const fifth = await verify(phone, wrong)
    expect(fifth.status).toBe(401)
    expect(fifth.body.details.attemptsRemaining).toBe(0)

    const locked = await verify(phone, code)
    expect(locked.status).toBe(401)
    expect(locked.body.code).toBe('OTP_TOO_MANY_ATTEMPTS')
  })

  it('rejects an expired code', async () => {
    const phone = nextPhone()
    const code = await requestAndCode(phone)
    await sql`UPDATE otp_codes SET expires_at = now() - interval '1 second' WHERE phone_e164 = ${phone}`

    const response = await verify(phone, code)
    expect(response.status).toBe(401)
    expect(response.body.code).toBe('OTP_EXPIRED')
  })

  it('rate limits repeated OTP requests for one phone', async () => {
    const phone = nextPhone()
    for (let i = 0; i < 3; i += 1) {
      const response = await apiRequest('/v1/auth/otp/request', {
        method: 'POST',
        body: { phone, resend: true },
      })
      expect(response.status).toBe(200)
    }

    const limited = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone, resend: true },
    })
    expect(limited.status).toBe(429)
    expect(limited.body.code).toBe('OTP_RATE_LIMITED')
  })

  it('reuses a live OTP on request and only mints a new one on resend', async () => {
    const phone = nextPhone()
    const first = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone },
    })
    expect(first.status).toBe(200)
    const code = await latestSmsCode()

    const [before] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM otp_codes WHERE phone_e164 = ${phone}
    `

    const reused = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone },
    })
    expect(reused.status).toBe(200)
    expect(await latestSmsCode()).toBe(code)

    const [afterReuse] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM otp_codes WHERE phone_e164 = ${phone}
    `
    expect(Number(afterReuse?.count ?? 0)).toBe(Number(before?.count ?? 0))

    const resent = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone, resend: true },
    })
    expect(resent.status).toBe(200)
    const nextCode = await latestSmsCode()
    expect(nextCode).not.toBe(code)

    const [afterResend] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM otp_codes WHERE phone_e164 = ${phone}
    `
    expect(Number(afterResend?.count ?? 0)).toBe(Number(before?.count ?? 0) + 1)

    const verified = await verify(phone, nextCode)
    expect(verified.status).toBe(200)
  })

  it('rejects an invalid phone number', async () => {
    const response = await apiRequest('/v1/auth/otp/request', {
      method: 'POST',
      body: { phone: '1234567' },
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('INVALID_PHONE')
  })
})

describe('auth: sessions', () => {
  beforeEach(async () => {
    await resetDatabase()
    await resetRateLimits()
  })

  async function login() {
    const phone = nextPhone()
    const code = await requestAndCode(phone)
    const response = await verify(phone, code)
    expect(response.status).toBe(200)
    return response.body.tokens as {
      accessToken: string
      refreshToken: string
      refreshExpiresAt: string
    }
  }

  it('ends the session when the account no longer exists', async () => {
    const tokens = await login()
    const me = await apiRequest('/v1/me', { token: tokens.accessToken })
    expect(me.status).toBe(200)

    await sql`DELETE FROM users WHERE id = ${me.body.id}`

    const gone = await apiRequest('/v1/me', { token: tokens.accessToken })
    expect(gone.status).toBe(401)
    expect(gone.body.code).toBe('UNAUTHENTICATED')

    const refresh = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
    expect(refresh.status).toBe(401)
  })

  it('uses the access token on an authenticated route', async () => {
    const tokens = await login()
    const me = await apiRequest('/v1/me', { token: tokens.accessToken })
    expect(me.status).toBe(200)
    expect(me.body.role).toBe('customer')

    const anonymous = await apiRequest('/v1/me')
    expect(anonymous.status).toBe(401)
    expect(anonymous.body.code).toBe('UNAUTHENTICATED')
  })

  it('rotates refresh tokens and revokes the family on reuse', async () => {
    const tokens = await login()

    const rotated = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
    expect(rotated.status).toBe(200)
    expect(rotated.body.tokens.refreshToken).not.toBe(tokens.refreshToken)

    const reuse = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
    expect(reuse.status).toBe(401)
    expect(reuse.body.code).toBe('REFRESH_TOKEN_REUSED')

    const revoked = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rotated.body.tokens.refreshToken },
    })
    expect(revoked.status).toBe(401)
  })

  it('revokes the family on logout', async () => {
    const tokens = await login()

    const logout = await apiRequest('/v1/auth/logout', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
    expect(logout.status).toBe(200)

    const refresh = await apiRequest('/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
    expect(refresh.status).toBe(401)
  })

  it('updates the profile and anonymizes on account deletion', async () => {
    const tokens = await login()

    const updated = await apiRequest('/v1/me', {
      method: 'PATCH',
      token: tokens.accessToken,
      body: { fullName: 'Ama Mensah', language: 'tw' },
    })
    expect(updated.status).toBe(200)
    expect(updated.body.fullName).toBe('Ama Mensah')
    expect(updated.body.language).toBe('tw')

    const deleted = await apiRequest('/v1/me', {
      method: 'DELETE',
      token: tokens.accessToken,
    })
    expect(deleted.status).toBe(204)

    const me = await apiRequest('/v1/me', { token: tokens.accessToken })
    expect(me.status).toBe(200)
    expect(me.body.fullName).toBeNull()
    expect(me.body.phone.startsWith('deleted:')).toBe(true)
  })
})
