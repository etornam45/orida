import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { checkRateLimit } from '../../lib/rate-limit'
import { auth, memberRoles } from '../../plugins/auth'
import * as ordersService from '../orders/orders.service'
import * as service from './riders.service'

async function limit(key: string, max: number, windowMs: number): Promise<void> {
  if (!(await checkRateLimit(key, max, windowMs)).allowed) throw ApiError.rateLimited()
}

const docType = t.Union([
  t.Literal('ghana_card'),
  t.Literal('drivers_license'),
  t.Literal('bike_registration'),
  t.Literal('insurance'),
  t.Literal('selfie'),
])

export const riderRoutes = new Elysia({ prefix: '/rider', detail: { tags: ['Rider'] } })
  .use(auth)
  .post(
    '/apply',
    async ({ user, body }) => {
      await limit(`rider:apply:${user.id}`, 5, 60_000)
      return service.apply(user.id, body)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Apply to become a rider' },
      body: t.Object({
        fullName: t.String({ minLength: 2, maxLength: 120 }),
        vehicle: t.Object({
          plateNo: t.String({ minLength: 1, maxLength: 20 }),
          makeModel: t.Optional(t.Union([t.String({ maxLength: 80 }), t.Null()])),
          color: t.Optional(t.Union([t.String({ maxLength: 40 }), t.Null()])),
          hasBox: t.Optional(t.Boolean()),
        }),
      }),
    },
  )
  .get('/me', ({ user }) => service.me(user.id), {
    auth: memberRoles,
    detail: { summary: 'Get the current rider profile' },
  })
  .post(
    '/documents',
    async ({ user, body }) => {
      await limit(`rider:documents:${user.id}`, 20, 60_000)
      return service.addDocument(user.id, body)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Upload a rider document reference' },
      body: t.Object({
        type: docType,
        storageKey: t.String({ minLength: 1, maxLength: 500 }),
        expiresOn: t.Optional(t.Union([t.String({ maxLength: 10 }), t.Null()])),
      }),
    },
  )
  .get('/documents', ({ user }) => service.listDocuments(user.id), {
    auth: memberRoles,
    detail: { summary: 'List rider documents' },
  })
  .put(
    '/presence',
    async ({ user, body }) => {
      await limit(`rider:presence:${user.id}`, 120, 60_000)
      return service.setPresence(user.id, body)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Update rider online presence and location' },
      body: t.Object({
        online: t.Boolean(),
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
      }),
    },
  )
  .get(
    '/requests',
    async ({ user, query }) => {
      await limit(`rider:requests:${user.id}`, 60, 60_000)
      return ordersService.listAvailableOrders(user, query)
    },
    {
      auth: memberRoles,
      detail: { summary: 'List nearby delivery requests' },
      query: t.Object({
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
        radiusM: t.Optional(t.Numeric({ minimum: 500, maximum: 90_000 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
      }),
    },
  )
  .get('/earnings', ({ user }) => service.earnings(user.id), {
    auth: memberRoles,
    detail: { summary: 'Get rider earnings summary' },
  })
