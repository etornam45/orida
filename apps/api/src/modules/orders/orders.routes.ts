import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { checkRateLimit } from '../../lib/rate-limit'
import { auth, memberRoles } from '../../plugins/auth'
import * as service from './orders.service'

async function limit(key: string, max: number, windowMs: number): Promise<void> {
  if (!(await checkRateLimit(key, max, windowMs)).allowed) throw ApiError.rateLimited()
}

const point = t.Object({
  placeId: t.Optional(t.String({ minLength: 36, maxLength: 36 })),
  lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
  lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
  text: t.Optional(t.String({ maxLength: 200 })),
  source: t.Optional(t.Literal('mapbox')),
})

const orderParams = t.Object({ id: t.String({ maxLength: 36 }) })

const orderStatus = t.Union([
  t.Literal('searching'),
  t.Literal('confirmed'),
  t.Literal('in_transit'),
  t.Literal('delivered'),
  t.Literal('completed'),
  t.Literal('cancelled'),
  t.Literal('expired'),
  t.Literal('disputed'),
])

export const orderRoutes = new Elysia({ prefix: '/orders', detail: { tags: ['Orders'] } })
  .use(auth)
  .post(
    '/',
    async ({ user, body, set }) => {
      await limit(`orders:create:${user.id}`, 10, 60_000)
      set.status = 201
      return service.createOrder(user.id, body)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Create a delivery order' },
      body: t.Object({
        pickup: point,
        dropoff: point,
        packageSize: t.Union([t.Literal('small'), t.Literal('medium'), t.Literal('large')]),
        pickupContact: t.Optional(t.String({ maxLength: 24 })),
        receiverName: t.Optional(t.String({ maxLength: 120 })),
        receiverPhone: t.String({ minLength: 6, maxLength: 24 }),
        packageNote: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
        pickupAccuracy: t.Optional(
          t.Union([t.Literal('exact'), t.Literal('landmark'), t.Literal('area')]),
        ),
        proposedPrice: t.Optional(t.Numeric({ minimum: 1, maximum: 1_000_000 })),
      }),
    },
  )
  .get('/:id', ({ user, params }) => service.getOrder(user, params.id), {
    auth: true,
    detail: { summary: 'Get an order by id' },
    params: orderParams,
  })
  .post(
    '/:id/cancel',
    async ({ user, params, body }) => {
      await limit(`orders:cancel:${user.id}`, 30, 60_000)
      return service.cancelOrder(user, params.id, body.reason ?? null)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Cancel an order' },
      params: orderParams,
      body: t.Object({
        reason: t.Optional(t.Union([t.String({ maxLength: 200 }), t.Null()])),
      }),
    },
  )
  .post(
    '/:id/delivery-code',
    async ({ user, params }) => {
      await limit(`orders:code:${user.id}`, 10, 60_000)
      return service.rotateDeliveryCode(user, params.id)
    },
    {
      auth: ['customer', 'admin'],
      detail: { summary: 'Rotate the delivery confirmation code' },
      params: orderParams,
    },
  )
  .post(
    '/:id/pickup',
    async ({ user, params, body }) => {
      await limit(`orders:pickup:${user.id}`, 30, 60_000)
      return service.markPickedUp(user, params.id, body?.photoKey ?? null)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Mark an order as picked up' },
      params: orderParams,
      body: t.Optional(
        t.Object({ photoKey: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])) }),
      ),
    },
  )
  .post(
    '/:id/deliver',
    async ({ user, params, body }) => {
      await limit(`orders:deliver:${user.id}`, 30, 60_000)
      const code = body.otp ?? body.deliveryCode
      if (!code) throw ApiError.validation('deliveryCode is required')
      return service.markDelivered(user, params.id, code, body.photoKey ?? null)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Mark an order as delivered with code' },
      params: orderParams,
      body: t.Object({
        deliveryCode: t.Optional(t.String({ minLength: 6, maxLength: 6 })),
        otp: t.Optional(t.String({ minLength: 6, maxLength: 6 })),
        photoKey: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
      }),
    },
  )
  .post(
    '/:id/complete',
    async ({ user, params }) => {
      await limit(`orders:complete:${user.id}`, 30, 60_000)
      return service.completeOrder(user, params.id)
    },
    {
      auth: ['customer', 'admin'],
      detail: { summary: 'Complete a delivered order' },
      params: orderParams,
    },
  )
  .post(
    '/:id/raise-price',
    async ({ user, params, body }) => {
      await limit(`orders:raise:${user.id}`, 20, 60_000)
      return service.raisePrice(user, params.id, body.price)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Raise the proposed order price' },
      params: orderParams,
      body: t.Object({ price: t.Numeric({ minimum: 1, maximum: 1_000_000 }) }),
    },
  )
  .post(
    '/:id/rating',
    async ({ user, params, body }) => {
      await limit(`orders:rating:${user.id}`, 20, 60_000)
      return service.rateOrder(user, params.id, body.stars, body.comment ?? null)
    },
    {
      auth: true,
      detail: { summary: 'Rate a completed order' },
      params: orderParams,
      body: t.Object({
        stars: t.Numeric({ minimum: 1, maximum: 5 }),
        comment: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
      }),
    },
  )
  .post(
    '/:id/dispute',
    async ({ user, params, body }) => {
      await limit(`orders:dispute:${user.id}`, 10, 60_000)
      return service.openDispute(user, params.id, body.reason)
    },
    {
      auth: true,
      detail: { summary: 'Open a dispute on an order' },
      params: orderParams,
      body: t.Object({ reason: t.String({ minLength: 5, maxLength: 1000 }) }),
    },
  )
  .post(
    '/:id/accept',
    async ({ user, params }) => {
      await limit(`orders:accept:${user.id}`, 60, 60_000)
      return service.acceptFixedPrice(user, params.id)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Accept a fixed-price order as rider' },
      params: orderParams,
    },
  )
  .put(
    '/:id/pickup-pin',
    async ({ user, params, body }) => {
      await limit(`orders:pickup-pin:${user.id}`, 30, 60_000)
      return service.setPickupPin(user, params.id, body.lat, body.lng)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Set or update the pickup pin' },
      params: orderParams,
      body: t.Object({
        lat: t.Numeric({ minimum: -90, maximum: 90 }),
        lng: t.Numeric({ minimum: -180, maximum: 180 }),
      }),
    },
  )
  .post(
    '/:id/rider-cancel',
    async ({ user, params, body }) => {
      await limit(`orders:rider-cancel:${user.id}`, 20, 60_000)
      return service.riderCancel(user, params.id, body.reason)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Cancel an assigned order as rider' },
      params: orderParams,
      body: t.Object({ reason: t.String({ minLength: 3, maxLength: 500 }) }),
    },
  )

export const myOrderRoutes = new Elysia({ prefix: '/me/orders', detail: { tags: ['Orders'] } })
  .use(auth)
  .get('/', ({ user, query }) => service.listMyOrders(user, query), {
    auth: true,
    detail: { summary: 'List orders for the current user' },
    query: t.Object({
      status: t.Optional(orderStatus),
      scope: t.Optional(t.Union([t.Literal('sent'), t.Literal('jobs')])),
      before: t.Optional(t.String({ maxLength: 40 })),
      limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
    }),
  })

export const riderOrderRoutes = new Elysia({
  prefix: '/rider/orders',
  detail: { tags: ['Rider'] },
})
  .use(auth)
  .get(
    '/available',
    async ({ user, query }) => {
      await limit(`orders:available:${user.id}`, 60, 60_000)
      return service.listAvailableOrders(user, query)
    },
    {
      auth: memberRoles,
      detail: { summary: 'List available orders near the rider' },
      query: t.Object({
        lat: t.Optional(t.Numeric({ minimum: -90, maximum: 90 })),
        lng: t.Optional(t.Numeric({ minimum: -180, maximum: 180 })),
        radiusM: t.Optional(t.Numeric({ minimum: 500, maximum: 30_000 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
      }),
    },
  )
