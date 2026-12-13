import { sql } from '../src/db/client'

export async function resetDatabase(): Promise<void> {
  const [database] = await sql<{ name: string }[]>`SELECT current_database() AS name`
  if (!database?.name.endsWith('_test')) {
    throw new Error(`Refusing to reset database ${database?.name ?? 'unknown'}`)
  }
  await sql`
    TRUNCATE TABLE users, otp_codes, refresh_tokens, idempotency_keys, jobs, cron_state,
      places, place_candidates, saved_places, app_config, rate_limits,
      orders, order_events, order_photos, offers, ratings, location_pings,
      rider_profiles, rider_documents, vehicles,
      rider_accounts, rider_topups, ledger_entries, webhook_events,
      disputes, ussd_sessions
    RESTART IDENTITY CASCADE
  `
}

export async function waitFor<T>(
  check: () => Promise<T | null | undefined | false>,
  timeoutMs = 5000,
  intervalMs = 50,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const value = await check()
    if (value) return value
    await Bun.sleep(intervalMs)
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms`)
}

export async function apiRequest(
  path: string,
  options: {
    method?: string
    body?: unknown
    token?: string
    headers?: Record<string, string>
  } = {},
): Promise<{ status: number; body: any }> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  if (options.token) headers.authorization = `Bearer ${options.token}`
  Object.assign(headers, options.headers ?? {})

  const response = await appHandle(
    new Request(`http://localhost${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
  )

  const text = await response.text()
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
  }
}

async function appHandle(request: Request): Promise<Response> {
  const { app } = await import('../src/app')
  return app.handle(request)
}

export async function latestSmsCode(): Promise<string> {
  const [row] = await sql<{ payload: { message?: string } }[]>`
    SELECT payload FROM jobs WHERE task = 'notify.sms' ORDER BY id DESC LIMIT 1
  `
  const message = row?.payload.message ?? ''
  const match = message.match(/\b(\d{6})\b/)
  if (!match?.[1]) throw new Error(`No OTP code found in SMS payload: ${message}`)
  return match[1]
}

let loginSeed = 5000

export async function loginAs(phone?: string): Promise<{
  token: string
  refreshToken: string
  phone: string
  user: any
}> {
  let resolvedPhone = phone
  if (!resolvedPhone) {
    loginSeed += 1
    resolvedPhone = uniquePhone(loginSeed)
  }

  const requested = await apiRequest('/v1/auth/otp/request', {
    method: 'POST',
    body: { phone: resolvedPhone },
  })
  if (requested.status !== 200) throw new Error(`OTP request failed: ${requested.status}`)
  const code = await latestSmsCode()
  const verified = await apiRequest('/v1/auth/otp/verify', {
    method: 'POST',
    body: { phone: resolvedPhone, code, deviceId: 'test-device' },
  })
  if (verified.status !== 200) throw new Error(`OTP verify failed: ${verified.status}`)
  return {
    token: verified.body.tokens.accessToken,
    refreshToken: verified.body.tokens.refreshToken,
    phone: resolvedPhone,
    user: verified.body.user,
  }
}

export async function loginAsRider(
  phone?: string,
  options: { approved?: boolean; withLocation?: boolean } = {},
): Promise<{
  token: string
  refreshToken: string
  phone: string
  user: any
}> {
  const approved = options.approved ?? true
  const withLocation = options.withLocation ?? true
  const session = await loginAs(phone)

  await sql`
    UPDATE users
    SET full_name = COALESCE(full_name, 'Test Rider'),
        updated_at = now()
    WHERE id = ${session.user.id}
  `

  await sql`
    INSERT INTO rider_profiles (
      user_id,
      status,
      is_online,
      last_location,
      last_seen_at,
      approved_at
    )
    VALUES (
      ${session.user.id},
      ${approved ? 'approved' : 'pending'}::rider_status,
      true,
      CASE
        WHEN ${withLocation}
          THEN ST_SetSRID(ST_MakePoint(-1.6244, 6.6885), 4326)::geography
        ELSE NULL
      END,
      now(),
      CASE WHEN ${approved} THEN now() ELSE NULL END
    )
    ON CONFLICT (user_id) DO UPDATE SET
      status = EXCLUDED.status,
      is_online = EXCLUDED.is_online,
      last_location = EXCLUDED.last_location,
      last_seen_at = EXCLUDED.last_seen_at,
      approved_at = EXCLUDED.approved_at
  `

  await sql`
    INSERT INTO rider_accounts (rider_id, balance, credit_limit, status)
    VALUES (${session.user.id}, 5000, 0, 'active')
    ON CONFLICT (rider_id) DO UPDATE SET
      balance = GREATEST(rider_accounts.balance, EXCLUDED.balance),
      credit_limit = GREATEST(rider_accounts.credit_limit, EXCLUDED.credit_limit)
  `

  const refreshed = await apiRequest('/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: session.refreshToken },
  })
  if (refreshed.status !== 200) throw new Error(`Rider refresh failed: ${refreshed.status}`)

  return {
    token: refreshed.body.tokens.accessToken,
    refreshToken: refreshed.body.tokens.refreshToken,
    phone: session.phone,
    user: refreshed.body.user,
  }
}

export function uniquePhone(seed: number): string {
  return `+2335${String(seed).padStart(8, '0')}`
}

export async function loginAsAdmin(): Promise<{
  token: string
  refreshToken: string
  phone: string
  user: any
}> {
  const session = await loginAs()
  await sql`UPDATE users SET role = 'admin'::user_role WHERE id = ${session.user.id}`
  const refreshed = await apiRequest('/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: session.refreshToken },
  })
  if (refreshed.status !== 200) throw new Error(`admin token refresh failed: ${refreshed.status}`)
  return {
    token: refreshed.body.tokens.accessToken,
    refreshToken: refreshed.body.tokens.refreshToken,
    phone: session.phone,
    user: refreshed.body.user,
  }
}
