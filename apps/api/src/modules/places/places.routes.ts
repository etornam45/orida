import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { checkRateLimit } from '../../lib/rate-limit'
import { auth } from '../../plugins/auth'
import * as service from './places.service'

async function limit(key: string, max: number, windowMs: number): Promise<void> {
  if (!(await checkRateLimit(key, max, windowMs)).allowed) throw ApiError.rateLimited()
}

export const placeRoutes = new Elysia({ prefix: '/places', detail: { tags: ['Places'] } })
  .use(auth)
  .get(
    '/search',
    async ({ user, query }) => {
      await limit(`places:search:${user.id}`, 120, 60_000)
      return service.searchPlaces(query)
    },
    {
      auth: true,
      detail: { summary: 'Search catalog places by text' },
      query: t.Object({
        q: t.String({ minLength: 1, maxLength: 80 }),
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 20 })),
      }),
    },
  )
  .get(
    '/geocode',
    async ({ user, query }) => {
      await limit(`places:geocode:${user.id}`, 60, 60_000)
      return service.searchMapboxPlaces(query)
    },
    {
      auth: true,
      detail: { summary: 'Geocode an address via Mapbox' },
      query: t.Object({
        q: t.String({ minLength: 1, maxLength: 80 }),
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 5 })),
      }),
    },
  )
  .get(
    '/nearby',
    async ({ user, query }) => {
      await limit(`places:nearby:${user.id}`, 60, 60_000)
      return service.nearbyPlaces(query)
    },
    {
      auth: true,
      detail: { summary: 'List places near a coordinate' },
      query: t.Object({
        lat: t.Numeric({ minimum: -90, maximum: 90 }),
        lng: t.Numeric({ minimum: -180, maximum: 180 }),
        radiusM: t.Optional(t.Numeric({ minimum: 25, maximum: 20_000 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 20 })),
      }),
    },
  )
  .get(
    '/reverse',
    async ({ user, query }) => {
      await limit(`places:reverse:${user.id}`, 60, 60_000)
      return service.reversePlace(query.lat, query.lng, query.radiusM)
    },
    {
      auth: true,
      detail: { summary: 'Reverse-geocode a coordinate to a place' },
      query: t.Object({
        lat: t.Numeric({ minimum: -90, maximum: 90 }),
        lng: t.Numeric({ minimum: -180, maximum: 180 }),
        radiusM: t.Optional(t.Numeric({ minimum: 25, maximum: 500 })),
      }),
    },
  )
  .get(
    '/:id',
    async ({ user, params }) => {
      await limit(`places:get:${user.id}`, 120, 60_000)
      return service.getPlace(params.id)
    },
    {
      auth: true,
      detail: { summary: 'Get a place by id' },
      params: t.Object({ id: t.String({ maxLength: 64 }) }),
    },
  )
