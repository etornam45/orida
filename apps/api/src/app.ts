import { cors } from '@elysiajs/cors'
import { swagger } from '@elysiajs/swagger'
import { Elysia } from 'elysia'
import { env } from './config/env'
import { sql } from './db/client'
import { adminRoutes } from './modules/admin/admin.routes'
import { authRoutes } from './modules/auth/auth.routes'
import { offerRoutes } from './modules/offers/offers.routes'
import { myOrderRoutes, orderRoutes, riderOrderRoutes } from './modules/orders/orders.routes'
import { placeRoutes } from './modules/places/places.routes'
import { quoteRoutes } from './modules/quotes/quotes.routes'
import { wsRoutes } from './modules/realtime/gateway'
import { riderRoutes } from './modules/riders/riders.routes'
import { savedPlaceRoutes } from './modules/saved-places/saved-places.routes'
import { uploadRoutes } from './modules/uploads/uploads.routes'
import { userRoutes } from './modules/users/users.routes'
import {
  adminWalletRoutes,
  paymentsWebhookRoutes,
  walletRoutes,
} from './modules/wallet/wallet.routes'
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
  .use(paymentsWebhookRoutes)
  .use(wsRoutes)
  .group('/v1', (group) =>
    group
      .use(authRoutes)
      .use(adminRoutes)
      .use(userRoutes)
      .use(placeRoutes)
      .use(savedPlaceRoutes)
      .use(quoteRoutes)
      .use(orderRoutes)
      .use(myOrderRoutes)
      .use(riderOrderRoutes)
      .use(offerRoutes)
      .use(riderRoutes)
      .use(uploadRoutes)
      .use(walletRoutes)
      .use(adminWalletRoutes),
  )

if (env.NODE_ENV !== 'production') {
  app.use(swagger({ path: '/docs' }))
}

export type App = typeof app
