import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { checkRateLimit } from '../../lib/rate-limit'
import { auth } from '../../plugins/auth'
import * as service from './saved-places.service'

async function limit(key: string, max: number, windowMs: number): Promise<void> {
  if (!(await checkRateLimit(key, max, windowMs)).allowed) throw ApiError.rateLimited()
}

const landmark = t.Optional(t.Union([t.String({ maxLength: 200 }), t.Null()]))

export const savedPlaceRoutes = new Elysia({
  prefix: '/me/saved-places',
  detail: { tags: ['Saved places'] },
})
  .use(auth)
  .get('/', ({ user }) => service.listSavedPlaces(user.id), {
    auth: true,
    detail: { summary: 'List saved places' },
  })
  .post(
    '/',
    async ({ user, body, set }) => {
      await limit(`saved-places:write:${user.id}`, 30, 60_000)
      set.status = 201
      return service.createSavedPlace(user.id, body)
    },
    {
      auth: true,
      detail: { summary: 'Create a saved place' },
      body: t.Object({
        label: t.String({ minLength: 1, maxLength: 40 }),
        placeId: t.Optional(t.String({ minLength: 36, maxLength: 36 })),
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
        addressText: t.Optional(t.String({ minLength: 1, maxLength: 200 })),
        landmark,
        source: t.Optional(t.Literal('mapbox')),
      }),
    },
  )
  .post(
    '/:id/use',
    async ({ user, params, set }) => {
      await limit(`saved-places:write:${user.id}`, 30, 60_000)
      await service.useSavedPlace(user.id, params.id)
      set.status = 204
      return null
    },
    {
      auth: true,
      detail: { summary: 'Mark a saved place as recently used' },
      params: t.Object({ id: t.String({ maxLength: 36 }) }),
    },
  )
  .patch(
    '/:id',
    async ({ user, params, body }) => {
      await limit(`saved-places:write:${user.id}`, 30, 60_000)
      return service.updateSavedPlace(user.id, params.id, body)
    },
    {
      auth: true,
      detail: { summary: 'Update a saved place' },
      params: t.Object({ id: t.String({ maxLength: 36 }) }),
      body: t.Object({
        label: t.Optional(t.String({ minLength: 1, maxLength: 40 })),
        addressText: t.Optional(t.String({ minLength: 1, maxLength: 200 })),
        landmark,
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
      }),
    },
  )
  .delete(
    '/:id',
    async ({ user, params, set }) => {
      await limit(`saved-places:write:${user.id}`, 30, 60_000)
      await service.deleteSavedPlace(user.id, params.id)
      set.status = 204
      return null
    },
    {
      auth: true,
      detail: { summary: 'Delete a saved place' },
      params: t.Object({ id: t.String({ maxLength: 36 }) }),
    },
  )
