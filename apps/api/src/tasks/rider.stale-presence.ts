import { sql } from '../db/client'
import type { TaskDef } from '../queue/types'

export const riderStalePresence: TaskDef = {
  async run() {
    await sql`
      UPDATE rider_profiles
      SET is_online = false
      WHERE is_online = true
        AND last_seen_at IS NOT NULL
        AND last_seen_at < now() - interval '2 minutes'
    `
  },
}
