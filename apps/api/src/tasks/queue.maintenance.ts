import { sql } from '../db/client'
import type { TaskDef } from '../queue/types'

export const queueMaintenance: TaskDef = {
  async run() {
    await sql`
      UPDATE jobs
      SET failed_at = now(), locked_at = NULL, locked_by = NULL, updated_at = now()
      WHERE failed_at IS NULL
        AND locked_at IS NOT NULL
        AND locked_at < now() - interval '10 minutes'
        AND attempts >= max_attempts
    `
  },
}
