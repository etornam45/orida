import { DATA_RETENTION_DAYS } from '@orida/shared'
import { sql } from '../db/client'
import type { TaskDef } from '../queue/types'

export const dataRetention: TaskDef = {
  async run() {
    const pings = await sql`
      DELETE FROM location_pings
      WHERE recorded_at < now() - (${DATA_RETENTION_DAYS}::int * interval '1 day')
      RETURNING id
    `
    const otps = await sql`
      DELETE FROM otp_codes WHERE expires_at < now() - interval '1 day' RETURNING id
    `
    const tokens = await sql`
      DELETE FROM refresh_tokens WHERE expires_at < now() - interval '1 day' RETURNING id
    `
    const jobs = await sql`
      DELETE FROM jobs
      WHERE failed_at IS NOT NULL
        AND failed_at < now() - (${DATA_RETENTION_DAYS}::int * interval '1 day')
      RETURNING id
    `
    const idempotency = await sql`
      DELETE FROM idempotency_keys WHERE expires_at < now() RETURNING key
    `
    void { pings, otps, tokens, jobs, idempotency }
  },
}
