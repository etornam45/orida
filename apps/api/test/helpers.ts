import { sql } from '../src/db/client'

export async function resetDatabase(): Promise<void> {
  await sql`
    TRUNCATE TABLE users, otp_codes, idempotency_keys, jobs, cron_state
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
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<{ status: number; body: any }> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  if (options.token) headers.authorization = `Bearer ${options.token}`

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

export function uniquePhone(seed: number): string {
  return `+2335${String(seed).padStart(8, '0')}`
}
