import { app } from './app'
import { env } from './config/env'
import { closeDb } from './db/client'
import { logger } from './lib/logger'
import { startRealtimeListener, stopRealtimeListener } from './modules/realtime/gateway'
import { runMigrations } from './scripts/migrate'

export type { App } from './app'

let stopping = false

async function start(): Promise<void> {
  if (env.RUN_MIGRATIONS) {
    const applied = await runMigrations()
    if (applied.length > 0) logger.info('db.migrated', { applied })
  }

  startRealtimeListener()
  app.listen({ port: env.PORT, hostname: env.HOST })
  logger.info('api.listening', { port: env.PORT, host: env.HOST, env: env.NODE_ENV })

  const shutdown = async (signal: string) => {
    stopping = true
    logger.info('api.shutdown', { signal })
    await app.stop()
    await stopRealtimeListener()
    await closeDb()
    process.exit(0)
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'))
  process.on('SIGINT', () => void shutdown('SIGINT'))
}

if (import.meta.main) {
  start().catch((error) => {
    if (stopping) return
    logger.error('api.start_failed', { error: String(error) })
    process.exit(1)
  })
}
