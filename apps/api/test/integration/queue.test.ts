import { beforeEach, describe, expect, it } from 'bun:test'
import { sql } from '../../src/db/client'
import { cancelJob, enqueue } from '../../src/queue/enqueue'
import { tickSchedules } from '../../src/queue/scheduler'
import { claimJobs, createWorker, touchLocks } from '../../src/queue/worker'
import { resetDatabase, waitFor } from '../helpers'

async function jobCount(key?: string): Promise<number> {
  const [row] = key
    ? await sql<
        { count: string }[]
      >`SELECT count(*)::text AS count FROM jobs WHERE job_key = ${key}`
    : await sql<{ count: string }[]>`SELECT count(*)::text AS count FROM jobs`
  return Number(row?.count ?? 0)
}

describe('queue: enqueue semantics', () => {
  beforeEach(resetDatabase)

  it('deduplicates by key and replaces the payload of a pending job', async () => {
    expect(await enqueue(sql, 'test.task', { n: 1 }, { key: 'replace-me' })).toBe(true)
    expect(await enqueue(sql, 'test.task', { n: 2 }, { key: 'replace-me' })).toBe(true)

    const [row] = await sql<{ payload: { n: number }; attempts: number }[]>`
      SELECT payload, attempts FROM jobs WHERE job_key = 'replace-me'
    `
    expect(await jobCount('replace-me')).toBe(1)
    expect(row?.payload.n).toBe(2)
    expect(row?.attempts).toBe(0)
  })

  it('ignores an enqueue for a key that is currently locked', async () => {
    await enqueue(sql, 'test.task', { n: 1 }, { key: 'running-me' })
    const [claimed] = await claimJobs(sql, 'worker-a', ['test.task'], 1, 120)
    expect(claimed).toBeDefined()

    expect(await enqueue(sql, 'test.task', { n: 2 }, { key: 'running-me' })).toBe(false)

    const [row] = await sql<{ payload: { n: number } }[]>`
      SELECT payload FROM jobs WHERE job_key = 'running-me'
    `
    expect(row?.payload.n).toBe(1)
  })

  it('cancels a pending job by key', async () => {
    await enqueue(sql, 'test.task', {}, { key: 'cancel-me' })
    expect(await cancelJob(sql, 'cancel-me')).toBe(1)
    expect(await jobCount('cancel-me')).toBe(0)
    expect(await enqueue(sql, 'test.task', {}, { key: 'cancel-me' })).toBe(true)
  })

  it('leaves no job when the caller transaction rolls back', async () => {
    await expect(
      sql.begin(async (tx) => {
        await enqueue(tx, 'test.task', {}, { key: 'rolled-back' })
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')

    expect(await jobCount('rolled-back')).toBe(0)
  })
})

describe('queue: claiming', () => {
  beforeEach(resetDatabase)

  it('lets exactly one worker claim a job', async () => {
    await enqueue(sql, 'test.task', {}, { key: 'race' })

    const [a, b] = await Promise.all([
      claimJobs(sql, 'worker-a', ['test.task'], 1, 120),
      claimJobs(sql, 'worker-b', ['test.task'], 1, 120),
    ])

    expect(a.length + b.length).toBe(1)
  })

  it('reclaims a job whose lock went stale', async () => {
    await enqueue(sql, 'test.task', {}, { key: 'stale' })
    const [first] = await claimJobs(sql, 'worker-a', ['test.task'], 1, 120)
    expect(first).toBeDefined()

    await sql`UPDATE jobs SET locked_at = now() - interval '10 minutes' WHERE job_key = 'stale'`

    const [second] = await claimJobs(sql, 'worker-b', ['test.task'], 1, 120)
    expect(second?.id).toBe(first?.id)
    expect(second?.attempts).toBe(2)
  })

  it('refreshes locks for running jobs', async () => {
    await enqueue(sql, 'test.task', {}, { key: 'heartbeat' })
    const [claimed] = await claimJobs(sql, 'worker-a', ['test.task'], 1, 120)
    await sql`UPDATE jobs SET locked_at = now() - interval '1 minute' WHERE job_key = 'heartbeat'`

    await touchLocks(sql, 'worker-a', [claimed!.id])

    const [row] = await sql<{ fresh: boolean }[]>`
      SELECT locked_at > now() - interval '5 seconds' AS fresh FROM jobs WHERE job_key = 'heartbeat'
    `
    expect(row?.fresh).toBe(true)
  })
})

describe('queue: worker execution', () => {
  beforeEach(resetDatabase)

  it('runs a job and deletes it', async () => {
    let runs = 0
    const worker = createWorker(
      sql,
      {
        'test.ok': {
          run: async () => {
            runs += 1
          },
        },
      },
      { concurrency: 1, pollMs: 5000 },
    )

    const started = worker.start()
    await Bun.sleep(250)
    await enqueue(sql, 'test.ok', {}, { key: 'ok' })

    await waitFor(async () => runs === 1)
    expect(runs).toBe(1)
    await waitFor(async () => (await jobCount('ok')) === 0)

    await worker.stop()
    await started
  })

  it('retries with backoff and marks the job dead after max attempts', async () => {
    let runs = 0
    const worker = createWorker(
      sql,
      {
        'test.fail': {
          backoffSec: 0.01,
          run: async () => {
            runs += 1
            throw new Error('boom')
          },
        },
      },
      { concurrency: 1, pollMs: 25 },
    )

    const started = worker.start()
    await enqueue(sql, 'test.fail', {}, { key: 'fail', maxAttempts: 2 })

    const dead = await waitFor(async () => {
      const [row] = await sql<{ failed_at: Date | null; attempts: number; last_error: string }[]>`
        SELECT failed_at, attempts, last_error FROM jobs WHERE job_key = 'fail'
      `
      return row?.failed_at ? row : null
    })

    expect(runs).toBe(2)
    expect(dead.attempts).toBe(2)
    expect(dead.last_error).toContain('boom')

    await worker.stop()
    await started
  })

  it('times out a hung task and keeps the job for retry/dead handling', async () => {
    const worker = createWorker(
      sql,
      {
        'test.slow': {
          timeoutMs: 50,
          backoffSec: 0.01,
          run: () => new Promise<void>(() => {}),
        },
      },
      { concurrency: 1, pollMs: 25 },
    )

    const started = worker.start()
    await enqueue(sql, 'test.slow', {}, { key: 'slow', maxAttempts: 1 })

    const dead = await waitFor(async () => {
      const [row] = await sql<{ failed_at: Date | null; last_error: string }[]>`
        SELECT failed_at, last_error FROM jobs WHERE job_key = 'slow'
      `
      return row?.failed_at ? row : null
    })

    expect(dead.last_error).toContain('task timeout')

    await worker.stop()
    await started
  })
})

describe('queue: cron scheduler', () => {
  beforeEach(resetDatabase)

  it('enqueues one job per slot even with two schedulers racing', async () => {
    const schedule = { task: 'test.cron', cron: '* * * * *' }
    const previous = new Date(Date.now() - 3 * 60 * 1000)
    await sql`
      INSERT INTO cron_state (task, last_slot)
      VALUES ('test.cron', ${previous.toISOString()}::timestamptz)
    `

    const [a, b] = await Promise.all([
      tickSchedules(sql, [schedule]),
      tickSchedules(sql, [schedule]),
    ])

    expect(a + b).toBe(1)
    expect(await jobCount()).toBe(1)

    const [state] = await sql<{ last_slot: Date }[]>`
      SELECT last_slot FROM cron_state WHERE task = 'test.cron'
    `
    expect(new Date(state!.last_slot).getTime()).toBeGreaterThan(previous.getTime())
  })

  it('does not enqueue the same slot twice on repeat ticks', async () => {
    const schedule = { task: 'test.cron', cron: '* * * * *' }
    const previous = new Date(Date.now() - 3 * 60 * 1000)
    await sql`
      INSERT INTO cron_state (task, last_slot)
      VALUES ('test.cron', ${previous.toISOString()}::timestamptz)
    `

    expect(await tickSchedules(sql, [schedule])).toBe(1)
    expect(await tickSchedules(sql, [schedule])).toBe(0)
    expect(await jobCount()).toBe(1)
  })
})
