import { sql } from '../db/client'

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterMs: number }

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const resetAt = new Date(Date.now() + windowMs).toISOString()
  const [row] = await sql<{ count: number; reset_at: Date | string }[]>`
    INSERT INTO rate_limits (key, count, reset_at)
    VALUES (${key}, 1, ${resetAt}::timestamptz)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.reset_at <= now() THEN 1
        ELSE rate_limits.count + 1
      END,
      reset_at = CASE
        WHEN rate_limits.reset_at <= now() THEN ${resetAt}::timestamptz
        ELSE rate_limits.reset_at
      END
    RETURNING count, reset_at
  `
  if (!row) {
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 }
  }

  const count = Number(row.count)
  const resetMs = new Date(row.reset_at).getTime()
  const allowed = count <= limit
  return {
    allowed,
    remaining: Math.max(0, limit - count),
    retryAfterMs: allowed ? 0 : Math.max(0, resetMs - Date.now()),
  }
}

export async function resetRateLimits(): Promise<void> {
  await sql`TRUNCATE rate_limits`
}
