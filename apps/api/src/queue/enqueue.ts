import { TASK_DEFAULTS } from './task-defaults'
import type { EnqueueOpts, QueueSql } from './types'

/**
 * Enqueues a job inside the caller's transaction (when `sql` is a transaction).
 * Returns false when a live job with the same key is currently locked (the call is ignored).
 */
export async function enqueue(
  sql: QueueSql,
  task: string,
  payload: unknown = {},
  options: EnqueueOpts = {},
): Promise<boolean> {
  const defaults = TASK_DEFAULTS[task] ?? {}
  const rows = await sql`
    INSERT INTO jobs (task, payload, run_at, priority, max_attempts, job_key)
    VALUES (
      ${task},
      ${JSON.stringify(payload)}::jsonb,
      now() + (${options.delayMs ?? 0}::int * interval '1 millisecond'),
      ${options.priority ?? defaults.priority ?? 0},
      ${options.maxAttempts ?? defaults.maxAttempts ?? 3},
      ${options.key ?? null}
    )
    ON CONFLICT (job_key) WHERE job_key IS NOT NULL AND failed_at IS NULL
    DO UPDATE SET
      payload = EXCLUDED.payload,
      run_at = EXCLUDED.run_at,
      priority = EXCLUDED.priority,
      max_attempts = EXCLUDED.max_attempts,
      attempts = 0,
      updated_at = now()
    WHERE jobs.locked_at IS NULL
    RETURNING id
  `

  await sql`SELECT pg_notify('jobs', ${task})`
  return rows.length > 0
}

/** Cancels a pending job by key. A running job is not cancellable; tasks must re-check state. */
export async function cancelJob(sql: QueueSql, key: string): Promise<number> {
  const rows = await sql`
    DELETE FROM jobs
    WHERE job_key = ${key} AND failed_at IS NULL AND locked_at IS NULL
    RETURNING id
  `
  return rows.length
}
