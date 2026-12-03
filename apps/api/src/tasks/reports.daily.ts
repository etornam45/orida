import { sql } from '../db/client'
import { logger } from '../lib/logger'
import type { TaskDef } from '../queue/types'

export const reportsDaily: TaskDef = {
  async run() {
    const [orders] = await sql<{ created: number; delivered: number; cancelled: number }[]>`
      SELECT
        count(*) FILTER (WHERE created_at >= now() - interval '1 day')::int AS created,
        count(*) FILTER (WHERE delivered_at >= now() - interval '1 day')::int AS delivered,
        count(*) FILTER (WHERE cancelled_at >= now() - interval '1 day')::int AS cancelled
      FROM orders
    `
    const [money] = await sql<{ fees: number; topups: number }[]>`
      SELECT
        COALESCE((SELECT sum(amount) FROM ledger_entries
          WHERE type = 'fee_accrual' AND created_at >= now() - interval '1 day'), 0)::int AS fees,
        COALESCE((SELECT sum(amount) FROM rider_topups
          WHERE status = 'succeeded' AND credited_at >= now() - interval '1 day'), 0)::int AS topups
    `
    const [disputes] = await sql<{ open: number }[]>`
      SELECT count(*)::int AS open FROM disputes WHERE status = 'open'
    `
    logger.info('reports.daily', { orders, money, disputes })
  },
}
