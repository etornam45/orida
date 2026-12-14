import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { checkRateLimit } from '../../lib/rate-limit'
import { auth } from '../../plugins/auth'
import * as service from './quotes.service'

const point = t.Object({
  placeId: t.Optional(t.String({ minLength: 36, maxLength: 36 })),
  lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
  lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
  text: t.Optional(t.String({ maxLength: 200 })),
  source: t.Optional(t.Literal('mapbox')),
})

export const quoteRoutes = new Elysia({ prefix: '/quotes', detail: { tags: ['Quotes'] } })
  .use(auth)
  .post(
    '/',
    async ({ user, body }) => {
      if (!(await checkRateLimit(`quotes:${user.id}`, 60, 60_000)).allowed) {
        throw ApiError.rateLimited()
      }
      return service.createQuote(body)
    },
    {
      auth: true,
      detail: { summary: 'Create a delivery price quote' },
      body: t.Object({
        pickup: point,
        dropoff: point,
        packageSize: t.Union([t.Literal('small'), t.Literal('medium'), t.Literal('large')]),
      }),
    },
  )
