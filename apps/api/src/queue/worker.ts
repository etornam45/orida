import type postgres from 'postgres'
import { logger } from '../lib/logger'
import type { TaskDef } from './types'

export interface ClaimedJob {
  id: number
  task: string
  payload: any
  attempts: number
}

export async function claimJobs(
  sql: postgres.Sql,
  workerId: string,
  taskNames: string[],
  limit: number,
  lockTimeoutSec: number,
): Promise<ClaimedJob[]> {
  if (taskNames.length === 0 || limit <= 0) return []

  return sql<ClaimedJob[]>`
    WITH picked AS (
      SELECT id FROM jobs
      WHERE failed_at IS NULL
        AND run_at <= now()
        AND attempts < max_attempts
        AND task = ANY(${taskNames}::text[])
        AND (locked_at IS NULL OR locked_at < now() - make_interval(secs => ${lockTimeoutSec}::int))
      ORDER BY priority DESC, run_at
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE jobs j
    SET locked_at = now(), locked_by = ${workerId}, attempts = j.attempts + 1, updated_at = now()
    FROM picked
    WHERE j.id = picked.id
    RETURNING j.id, j.task, j.payload, j.attempts
  `
}

export async function touchLocks(
  sql: postgres.Sql,
  workerId: string,
  ids: number[],
): Promise<void> {
  if (ids.length === 0) return
  await sql`
    UPDATE jobs SET locked_at = now()
    WHERE locked_by = ${workerId} AND id = ANY(${ids}::bigint[])
  `
}

export interface WorkerOptions {
  concurrency?: number
  pollMs?: number
  lockTimeoutSec?: number
  heartbeatMs?: number
}

export function createWorker(
  sql: postgres.Sql,
  tasks: Record<string, TaskDef>,
  options: WorkerOptions = {},
) {
  const concurrency = options.concurrency ?? 10
  const pollMs = options.pollMs ?? 2000
  const lockTimeoutSec = options.lockTimeoutSec ?? 120
  const heartbeatMs = options.heartbeatMs ?? 30_000
  const workerId = `${Bun.env.HOSTNAME ?? 'worker'}:${process.pid}:${crypto.randomUUID().slice(0, 8)}`
  const taskNames = Object.keys(tasks)
  const running = new Set<number>()

  let stopping = false
  let wake: (() => void) | null = null

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms)
      wake = () => {
        clearTimeout(timer)
        resolve()
      }
    })

  async function execute(job: ClaimedJob): Promise<void> {
    const def = tasks[job.task]
    if (!def) {
      await sql`
        UPDATE jobs SET failed_at = now(), last_error = ${`unknown task ${job.task}`}, updated_at = now()
        WHERE id = ${job.id} AND locked_by = ${workerId} AND attempts = ${job.attempts}
      `
      running.delete(job.id)
      wake?.()
      return
    }

    const controller = new AbortController()
    const timeoutMs = def.timeoutMs ?? 30_000
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      await Promise.race([
        def.run(job.payload, {
          jobId: job.id,
          attempt: job.attempts,
          signal: controller.signal,
        }),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener('abort', () => reject(new Error('task timeout')))
        }),
      ])

      await sql`
        DELETE FROM jobs
        WHERE id = ${job.id} AND locked_by = ${workerId} AND attempts = ${job.attempts}
      `
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await sql`
        UPDATE jobs
        SET locked_at = NULL,
            locked_by = NULL,
            last_error = ${message.slice(0, 2000)},
            run_at = now() + make_interval(
              secs => LEAST(${def.backoffSec ?? 5}::double precision * power(2, attempts), 3600)
            ),
            failed_at = CASE WHEN attempts >= max_attempts THEN now() END,
            updated_at = now()
        WHERE id = ${job.id} AND locked_by = ${workerId} AND attempts = ${job.attempts}
      `
      logger.warn('queue.task_failed', {
        jobId: job.id,
        task: job.task,
        attempt: job.attempts,
        error: message,
      })
    } finally {
      clearTimeout(timer)
      running.delete(job.id)
      wake?.()
    }
  }

  const heartbeat = setInterval(() => {
    if (running.size > 0) {
      touchLocks(sql, workerId, [...running]).catch((error) =>
        logger.error('queue.heartbeat_failed', { error: String(error) }),
      )
    }
  }, heartbeatMs)
  ;(heartbeat as unknown as { unref?: () => void }).unref?.()

  return {
    workerId,
    async start() {
      const listener = await sql.listen('jobs', () => wake?.())
      try {
        while (!stopping) {
          const free = concurrency - running.size
          const jobs =
            free > 0
              ? await claimJobs(sql, workerId, taskNames, free, lockTimeoutSec).catch((error) => {
                  logger.error('queue.claim_failed', { error: String(error) })
                  return [] as ClaimedJob[]
                })
              : []

          for (const job of jobs) {
            running.add(job.id)
            void execute(job)
          }

          if (jobs.length === 0) await sleep(pollMs)
        }
      } finally {
        await listener.unlisten()
      }
    },
    async stop(graceMs = 30_000) {
      stopping = true
      wake?.()
      clearInterval(heartbeat)

      const deadline = Date.now() + graceMs
      while (running.size > 0 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
    },
  }
}
