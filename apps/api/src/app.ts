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
  .get('/healthz', () => 'ok', {
    detail: { tags: ['Health'], summary: 'Liveness check' },
  })
  .get(
    '/readyz',
    async ({ set }) => {
      try {
        await sql`SELECT 1`
        return { status: 'ready', gitSha: env.GIT_SHA }
      } catch {
        set.status = 503
        return { status: 'unavailable', gitSha: env.GIT_SHA }
      }
    },
    {
      detail: { tags: ['Health'], summary: 'Readiness check with database ping' },
    },
  )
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

app.use(
  swagger({
    path: '/docs',
    documentation: {
      info: {
        title: 'Orida API',
        version: '0.1.0',
        description:
          'JSON API for Orida delivery. Most routes live under `/v1` and use a bearer access token from OTP login.',
      },
      tags: [
        { name: 'Health', description: 'Process liveness and readiness' },
        { name: 'Auth', description: 'OTP login, refresh, and logout' },
        { name: 'Profile', description: 'Current user profile and push token' },
        { name: 'Places', description: 'Place search, geocode, and lookup' },
        { name: 'Saved places', description: 'User saved pickup and dropoff places' },
        { name: 'Quotes', description: 'Delivery price quotes' },
        { name: 'Orders', description: 'Customer order lifecycle' },
        { name: 'Offers', description: 'Rider offers and negotiation' },
        { name: 'Rider', description: 'Rider onboarding, presence, and available jobs' },
        { name: 'Wallet', description: 'Rider wallet, ledger, and MoMo top-ups' },
        { name: 'Admin', description: 'Admin operations and rider wallet adjustments' },
        { name: 'Uploads', description: 'Presigned upload URLs' },
        { name: 'Webhooks', description: 'Payment provider callbacks' },
        { name: 'Realtime', description: 'WebSocket realtime gateway' },
      ],
      components: {
        securitySchemes: {
          bearer: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
  }),
)

export type App = typeof app
