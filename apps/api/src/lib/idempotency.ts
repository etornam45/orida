import { ApiError, IDEMPOTENCY_TTL_MS } from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../db/client'

export interface IdempotencyRecord {
  statusCode: number | null
  response: unknown
  requestHash: string | null
}

export type BeginResult =
  | { kind: 'acquired' }
  | { kind: 'replay'; statusCode: number; response: unknown }
  | { kind: 'in_progress' }

export function requireIdempotencyKey(headers: Record<string, string | undefined>): string {
  const key = headers['idempotency-key']?.trim()
  if (!key)
    throw new ApiError('IDEMPOTENCY_KEY_REQUIRED', 400, 'An Idempotency-Key header is required')
  if (key.length > 200) throw ApiError.validation('Idempotency-Key is too long')
  return key
}

export async function beginIdempotency(
  tx: postgres.TransactionSql,
  input: { scope: string; key: string; requestHash: string },
): Promise<BeginResult> {
  const expiresAt = new Date(Date.now() + IDEMPOTENCY_TTL_MS).toISOString()
  const inserted = await tx<{ id: string }[]>`
    INSERT INTO idempotency_keys (id, scope, key, request_hash, expires_at)
    VALUES (${Bun.randomUUIDv7()}, ${input.scope}, ${input.key}, ${input.requestHash}, ${expiresAt})
    ON CONFLICT (scope, key) DO NOTHING
    RETURNING id
  `
  if (inserted.length > 0) return { kind: 'acquired' }

  const [existing] = await tx<
    { status_code: number | null; response: unknown; request_hash: string | null }[]
  >`
    SELECT status_code, response, request_hash
    FROM idempotency_keys
    WHERE scope = ${input.scope} AND key = ${input.key}
    LIMIT 1
  `
  if (!existing) return { kind: 'acquired' }
  if (existing.request_hash && existing.request_hash !== input.requestHash) {
    throw new ApiError(
      'CONFLICT',
      409,
      'This Idempotency-Key was used with a different request payload',
    )
  }
  if (existing.status_code === null) return { kind: 'in_progress' }
  return { kind: 'replay', statusCode: existing.status_code, response: existing.response }
}

export async function saveIdempotency(
  sqlOrTx: postgres.Sql | postgres.TransactionSql,
  input: { scope: string; key: string; statusCode: number; response: unknown },
): Promise<void> {
  await sqlOrTx`
    UPDATE idempotency_keys
    SET status_code = ${input.statusCode},
        response = ${JSON.stringify(input.response)}::jsonb
    WHERE scope = ${input.scope} AND key = ${input.key}
  `
}

export async function purgeExpiredIdempotency(): Promise<number> {
  const rows = await sql`
    DELETE FROM idempotency_keys WHERE expires_at < now() RETURNING id
  `
  return rows.length
}
