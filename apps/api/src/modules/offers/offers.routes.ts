import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { checkRateLimit } from '../../lib/rate-limit'
import { auth, memberRoles } from '../../plugins/auth'
import * as service from './offers.service'

async function limit(key: string, max: number, windowMs: number): Promise<void> {
  if (!(await checkRateLimit(key, max, windowMs)).allowed) throw ApiError.rateLimited()
}

const params = t.Object({
  id: t.String({ maxLength: 36 }),
  offerId: t.String({ maxLength: 36 }),
})

const orderParams = t.Object({ id: t.String({ maxLength: 36 }) })

export const offerRoutes = new Elysia({ prefix: '/orders', detail: { tags: ['Offers'] } })
  .use(auth)
  .post(
    '/:id/offers',
    async ({ user, params: routeParams, body, set }) => {
      await limit(`offers:create:${user.id}`, 30, 60_000)
      set.status = 201
      return service.createOffer(user, routeParams.id, body)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Submit an offer on an order' },
      params: orderParams,
      body: t.Object({
        price: t.Numeric({ minimum: 1, maximum: 1_000_000 }),
        etaMinutes: t.Numeric({ minimum: 1, maximum: 180 }),
      }),
    },
  )
  .get('/:id/offers', ({ user, params: routeParams }) => service.listOffers(user, routeParams.id), {
    auth: true,
    detail: { summary: 'List offers for an order' },
    params: orderParams,
  })
  .post(
    '/:id/offers/:offerId/accept',
    async ({ user, params: routeParams }) => {
      await limit(`offers:accept:${user.id}`, 60, 60_000)
      return service.acceptOffer(user, routeParams.id, routeParams.offerId)
    },
    { auth: true, detail: { summary: 'Accept an offer' }, params },
  )
  .post(
    '/:id/offers/:offerId/reject',
    async ({ user, params: routeParams }) => {
      await limit(`offers:reject:${user.id}`, 60, 60_000)
      return service.rejectOffer(user, routeParams.id, routeParams.offerId)
    },
    { auth: true, detail: { summary: 'Reject an offer' }, params },
  )
  .post(
    '/:id/offers/:offerId/counter',
    async ({ user, params: routeParams, body, set }) => {
      await limit(`offers:counter:${user.id}`, 30, 60_000)
      set.status = 201
      return service.counterOffer(user, routeParams.id, routeParams.offerId, body)
    },
    {
      auth: true,
      detail: { summary: 'Counter an offer with a new price' },
      params,
      body: t.Object({
        price: t.Numeric({ minimum: 1, maximum: 1_000_000 }),
        etaMinutes: t.Optional(t.Numeric({ minimum: 1, maximum: 180 })),
      }),
    },
  )
  .post(
    '/:id/offers/:offerId/withdraw',
    async ({ user, params: routeParams }) => {
      await limit(`offers:withdraw:${user.id}`, 60, 60_000)
      return service.withdrawOffer(user, routeParams.id, routeParams.offerId)
    },
    { auth: true, detail: { summary: 'Withdraw an offer' }, params },
  )
