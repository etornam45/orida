import { cors } from '@elysiajs/cors'
import { swagger } from '@elysiajs/swagger'
import { Elysia } from 'elysia'
import { env } from './config/env'
import { sql } from './db/client'
import { authRoutes } from './modules/auth/auth.routes'
import { userRoutes } from './modules/users/users.routes'
import { errorHandler } from './plugins/error-handler'
import { requestLogger } from './plugins/logger'
import { requestId } from './plugins/request-id'

export const app = new Elysia()
  .use(requestId)
  .use(requestLogger)
  .use(errorHandler)
  .use(cors({ origin: env.ALLOWED_ORIGINS }))
  .get('/healthz', () => 'ok')
  .get('/readyz', async ({ set }) => {
    try {
      await sql`SELECT 1`
      return { status: 'ready', gitSha: env.GIT_SHA }
    } catch {
      set.status = 503
      return { status: 'unavailable', gitSha: env.GIT_SHA }
    }
  })
  .group('/v1', (group) => group.use(authRoutes).use(userRoutes))

if (env.NODE_ENV !== 'production') {
  app.use(swagger({ path: '/docs' }))
}

export type App = typeof app
