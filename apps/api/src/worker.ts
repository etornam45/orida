import { env } from './config/env'
import { closeDb, sql } from './db/client'
import { logger } from './lib/logger'
import { startScheduler } from './queue/scheduler'
import { SCHEDULES } from './queue/schedules'
import { createWorker } from './queue/worker'
import { TASKS } from './tasks'

const worker = createWorker(sql, TASKS)
const scheduler = startScheduler(sql, SCHEDULES)

let stopping = false

const touch = () => {
  Bun.write('/tmp/worker-alive', String(Date.now())).catch(() => {})
}
touch()
const heartbeatFile = setInterval(touch, 5000)
;(heartbeatFile as unknown as { unref?: () => void }).unref?.()

logger.info('worker.starting', {
  schedules: SCHEDULES.length,
  tasks: Object.keys(TASKS).length,
  env: env.NODE_ENV,
})

const shutdown = async (signal: string) => {
  stopping = true
  logger.info('worker.shutdown', { signal })
  scheduler.stop()
  clearInterval(heartbeatFile)
  await worker.stop()
  await closeDb()
  process.exit(0)
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))

worker.start().catch((error) => {
  if (stopping) return
  logger.error('worker.start_failed', { error: String(error) })
  process.exit(1)
})
