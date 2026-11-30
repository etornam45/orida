import { Cron } from 'croner'
import type postgres from 'postgres'
import { logger } from '../lib/logger'
import { enqueue } from './enqueue'

export interface Schedule {
  task: string
  cron: string
  catchUp?: boolean
}

const MAX_SLOTS_PER_TICK = 500

export async function tickSchedules(
  sql: postgres.Sql,
  schedules: Schedule[],
  now = new Date(),
): Promise<number> {
  let enqueued = 0

  for (const schedule of schedules) {
    const cron = new Cron(schedule.cron, { timezone: 'UTC', paused: true })

    try {
      const count = await sql.begin(async (tx) => {
        await tx`
          INSERT INTO cron_state (task, last_slot)
          VALUES (${schedule.task}, now())
          ON CONFLICT DO NOTHING
        `

        const [row] = await tx<{ last_slot: Date }[]>`
          SELECT last_slot FROM cron_state WHERE task = ${schedule.task} FOR UPDATE
        `
        if (!row) return 0

        const previous = new Date(row.last_slot)
        const slots: Date[] = []
        let cursor: Date | null = cron.nextRun(previous)

        while (cursor && cursor <= now && slots.length < MAX_SLOTS_PER_TICK) {
          slots.push(cursor)
          cursor = cron.nextRun(new Date(cursor.getTime() + 1))
        }

        if (slots.length === 0) return 0

        const selected = schedule.catchUp ? slots : slots.slice(-1)
        for (const slot of selected) {
          await enqueue(
            tx,
            schedule.task,
            { slot: slot.toISOString() },
            { key: `cron:${schedule.task}:${slot.toISOString()}` },
          )
        }

        const lastSlot = slots[slots.length - 1]!
        await tx`
          UPDATE cron_state
          SET last_slot = ${lastSlot.toISOString()}::timestamptz
          WHERE task = ${schedule.task}
        `
        return selected.length
      })

      enqueued += count
    } finally {
      cron.stop()
    }
  }

  return enqueued
}

export interface Scheduler {
  stop(): void
}

export function startScheduler(
  sql: postgres.Sql,
  schedules: Schedule[],
  intervalMs = 15_000,
): Scheduler {
  let stopped = false

  const tick = () => {
    if (stopped) return
    tickSchedules(sql, schedules).catch((error) =>
      logger.error('queue.scheduler_failed', { error: String(error) }),
    )
  }

  tick()
  const timer = setInterval(tick, intervalMs)
  ;(timer as unknown as { unref?: () => void }).unref?.()

  return {
    stop() {
      stopped = true
      clearInterval(timer)
    },
  }
}
