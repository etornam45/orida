import { Elysia } from 'elysia'
import { logger } from '../lib/logger'
import { requestId } from './request-id'

export const requestLogger = new Elysia({ name: 'request-logger' })
  .use(requestId)
  .onRequest(({ request }) => {
    ;(request as Request & { oridaStartedAt?: number }).oridaStartedAt = performance.now()
  })
  .onAfterResponse({ as: 'global' }, ({ request, set, requestId }) => {
    const started = (request as Request & { oridaStartedAt?: number }).oridaStartedAt
    const durationMs = started ? Math.round(performance.now() - started) : undefined
    logger.info('http.request', {
      requestId,
      method: request.method,
      path: new URL(request.url).pathname,
      status: typeof set.status === 'number' ? set.status : 200,
      durationMs,
    })
  })
