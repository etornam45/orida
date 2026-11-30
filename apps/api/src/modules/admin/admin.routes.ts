import { ApiError, normalizePhone, PhoneError, type UserRole } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { sql } from '../../db/client'
import { newId } from '../../lib/tokens'
import { auth } from '../../plugins/auth'
import * as ordersService from '../orders/orders.service'

const idParams = t.Object({ id: t.String({ maxLength: 64 }) })
const limitQuery = t.Object({
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  before: t.Optional(t.String({ maxLength: 64 })),
})

function adminOnly() {
  return { auth: ['admin'] as UserRole[] }
}

export const adminRoutes = new Elysia({ prefix: '/admin' })
  .use(auth)
  .get(
    '/riders',
    async ({ query }) => {
      const limit = query.limit ?? 50
      return sql`
        SELECT rp.user_id, u.full_name, u.phone_e164, rp.status, rp.is_online,
          u.rating_avg, rp.completed_count, u.created_at
        FROM rider_profiles rp
        JOIN users u ON u.id = rp.user_id
        WHERE (${query.status ?? null}::text IS NULL OR rp.status = ${query.status ?? null})
          AND (${query.before ?? null}::timestamptz IS NULL OR u.created_at < ${query.before ?? null}::timestamptz)
        ORDER BY u.created_at DESC
        LIMIT ${limit}
      `
    },
    {
      ...adminOnly(),
      query: t.Composite([
        limitQuery,
        t.Object({ status: t.Optional(t.String({ maxLength: 20 })) }),
      ]),
    },
  )
  .post(
    '/riders/:id/approve',
    async ({ params, user }) => {
      const rows = await sql`
        UPDATE rider_profiles SET status = 'approved', approved_by = ${user.id}
        WHERE user_id = ${params.id} AND status IN ('pending', 'rejected')
        RETURNING user_id, status
      `
      if (!rows[0]) throw ApiError.notFound('Rider application not found')
      return rows[0]
    },
    { ...adminOnly(), params: idParams },
  )
  .post(
    '/riders/:id/reject',
    async ({ params, body }) => {
      const rows = await sql`
        UPDATE rider_profiles SET status = 'rejected'
        WHERE user_id = ${params.id} AND status = 'pending'
        RETURNING user_id, status
      `
      if (!rows[0]) throw ApiError.notFound('Rider application not found')
      return { ...rows[0], reason: (body as { reason?: string } | undefined)?.reason ?? null }
    },
    {
      ...adminOnly(),
      params: idParams,
      body: t.Object({ reason: t.Optional(t.String({ maxLength: 500 })) }),
    },
  )
  .post(
    '/riders/:id/suspend',
    async ({ params, body }) => {
      const rows = await sql`
        UPDATE rider_profiles SET status = 'suspended', is_online = false
        WHERE user_id = ${params.id}
        RETURNING user_id, status
      `
      if (!rows[0]) throw ApiError.notFound('Rider not found')
      return { ...rows[0], reason: (body as { reason?: string } | undefined)?.reason ?? null }
    },
    {
      ...adminOnly(),
      params: idParams,
      body: t.Object({ reason: t.Optional(t.String({ maxLength: 500 })) }),
    },
  )
  .post(
    '/orders',
    async ({ body, set }) => {
      set.status = 201
      let phone: string
      try {
        phone = normalizePhone(body.phone)
      } catch (error) {
        if (error instanceof PhoneError) throw ApiError.validation(error.message)
        throw error
      }

      const [existing] = await sql<{ id: string }[]>`
        SELECT id FROM users WHERE phone_e164 = ${phone} LIMIT 1
      `
      let customerId = existing?.id
      if (!customerId) {
        customerId = newId()
        await sql`
          INSERT INTO users (id, phone_e164, role, signup_channel)
          VALUES (${customerId}, ${phone}, 'customer'::user_role, 'admin')
        `
      }

      return ordersService.createOrder(customerId, {
        ...body,
        channel: 'admin',
        autoAccept: body.autoAccept ?? false,
      })
    },
    {
      ...adminOnly(),
      body: t.Object({
        phone: t.String({ minLength: 7, maxLength: 20 }),
        pickup: t.Object({
          lat: t.Numeric({ minimum: -90, maximum: 90 }),
          lng: t.Numeric({ minimum: -180, maximum: 180 }),
          text: t.Optional(t.String({ maxLength: 200 })),
        }),
        dropoff: t.Object({
          lat: t.Numeric({ minimum: -90, maximum: 90 }),
          lng: t.Numeric({ minimum: -180, maximum: 180 }),
          text: t.Optional(t.String({ maxLength: 200 })),
        }),
        packageSize: t.Union([t.Literal('small'), t.Literal('medium'), t.Literal('large')]),
        receiverName: t.String({ minLength: 2, maxLength: 120 }),
        receiverPhone: t.String({ minLength: 7, maxLength: 20 }),
        proposedPrice: t.Optional(t.Numeric({ minimum: 1, maximum: 1_000_000 })),
        packageNote: t.Optional(t.String({ maxLength: 500 })),
        autoAccept: t.Optional(t.Boolean()),
      }),
    },
  )
  .get(
    '/orders',
    async ({ query }) => {
      const limit = query.limit ?? 50
      return sql`
        SELECT o.id, o.short_code, o.status, o.channel, o.pickup_text, o.dropoff_text,
          o.distance_m, o.proposed_price, o.agreed_price, o.platform_fee,
          o.customer_id, o.rider_id, o.created_at, o.confirmed_at, o.delivered_at
        FROM orders o
        WHERE (${query.status ?? null}::text IS NULL OR o.status = ${query.status ?? null})
          AND (${query.before ?? null}::timestamptz IS NULL OR o.created_at < ${query.before ?? null}::timestamptz)
        ORDER BY o.created_at DESC
        LIMIT ${limit}
      `
    },
    {
      ...adminOnly(),
      query: t.Composite([
        limitQuery,
        t.Object({ status: t.Optional(t.String({ maxLength: 20 })) }),
      ]),
    },
  )
  .get(
    '/disputes',
    async ({ query }) => {
      const limit = query.limit ?? 50
      return sql`
        SELECT d.*, o.short_code
        FROM disputes d
        JOIN orders o ON o.id = d.order_id
        WHERE (${query.status ?? null}::text IS NULL OR d.status = ${query.status ?? null})
        ORDER BY d.created_at DESC
        LIMIT ${limit}
      `
    },
    {
      ...adminOnly(),
      query: t.Object({
        status: t.Optional(t.String({ maxLength: 20 })),
        limit: t.Optional(t.Numeric()),
      }),
    },
  )
  .post(
    '/disputes/:id/resolve',
    async ({ params, body, user }) => {
      const rows = await sql`
        UPDATE disputes
        SET status = ${body.status}, resolution = ${body.resolution ?? null},
          resolved_by = ${user.id}, resolved_at = now()
        WHERE id = ${params.id} AND status = 'open'
        RETURNING *
      `
      if (!rows[0]) throw ApiError.notFound('Open dispute not found')
      return rows[0]
    },
    {
      ...adminOnly(),
      params: idParams,
      body: t.Object({
        status: t.Union([t.Literal('resolved'), t.Literal('rejected')]),
        resolution: t.Optional(t.String({ maxLength: 1000 })),
      }),
    },
  )
  .get(
    '/ledger',
    async ({ query }) => {
      const limit = query.limit ?? 100
      return sql`
        SELECT le.*, u.full_name
        FROM ledger_entries le
        LEFT JOIN users u ON u.id = le.rider_id
        WHERE (${query.riderId ?? null}::uuid IS NULL OR le.rider_id = ${query.riderId ?? null}::uuid)
        ORDER BY le.id DESC
        LIMIT ${limit}
      `
    },
    {
      ...adminOnly(),
      query: t.Object({
        riderId: t.Optional(t.String({ maxLength: 36 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 500 })),
      }),
    },
  )
  .get(
    '/jobs',
    async ({ query }) => {
      const limit = query.limit ?? 50
      return sql`
        SELECT id, task, payload, run_at, attempts, max_attempts, last_error, failed_at, created_at
        FROM jobs
        WHERE (${query.status ?? 'dead'} = 'all' OR (${query.status ?? 'dead'} = 'dead' AND failed_at IS NOT NULL))
        ORDER BY id DESC
        LIMIT ${limit}
      `
    },
    {
      ...adminOnly(),
      query: t.Object({
        status: t.Optional(t.String({ maxLength: 10 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 200 })),
      }),
    },
  )
  .post(
    '/jobs/:id/retry',
    async ({ params }) => {
      const rows = await sql`
        UPDATE jobs
        SET failed_at = NULL, attempts = 0, run_at = now(), locked_at = NULL, locked_by = NULL
        WHERE id = ${params.id}::bigint AND failed_at IS NOT NULL
        RETURNING id, task
      `
      if (!rows[0]) throw ApiError.notFound('Dead job not found')
      await sql`SELECT pg_notify('jobs', ${rows[0].task})`
      return rows[0]
    },
    { ...adminOnly(), params: idParams },
  )
  .delete(
    '/jobs/:id',
    async ({ params, set }) => {
      const rows = await sql`DELETE FROM jobs WHERE id = ${params.id}::bigint RETURNING id`
      if (!rows[0]) throw ApiError.notFound('Job not found')
      set.status = 204
    },
    { ...adminOnly(), params: idParams },
  )
  .get(
    '/config',
    async () => sql`SELECT key, value, updated_by, updated_at FROM app_config ORDER BY key`,
    adminOnly(),
  )
  .put(
    '/config/:id',
    async ({ params, body, user }) => {
      return sql`
        INSERT INTO app_config (key, value, updated_by, updated_at)
        VALUES (${params.id}, ${JSON.stringify(body.value)}::jsonb, ${user.id}, now())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
        RETURNING key, value, updated_at
      `
    },
    {
      ...adminOnly(),
      params: idParams,
      body: t.Object({ value: t.Unknown() }),
    },
  )
  .get(
    '/stats',
    async () => {
      const [orders] = await sql`
        SELECT
          count(*) FILTER (WHERE status = 'searching')::int AS searching,
          count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
          count(*) FILTER (WHERE status = 'in_transit')::int AS in_transit,
          count(*) FILTER (WHERE status = 'delivered')::int AS delivered,
          count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
          count(*) FILTER (WHERE created_at >= now() - interval '1 day')::int AS today
        FROM orders
      `
      const [riders] = await sql`
        SELECT
          count(*) FILTER (WHERE is_online)::int AS online,
          count(*) FILTER (WHERE status = 'pending')::int AS pending
        FROM rider_profiles
      `
      const [money] = await sql`
        SELECT
          COALESCE(sum(balance), 0)::int AS wallet_balance,
          COALESCE(sum(credit_limit), 0)::int AS credit_limit,
          count(*) FILTER (WHERE balance < 0)::int AS negative_wallets
        FROM rider_accounts
      `
      const [jobs] = await sql`
        SELECT
          count(*) FILTER (WHERE failed_at IS NULL AND locked_at IS NULL AND run_at <= now())::int AS due,
          count(*) FILTER (WHERE failed_at IS NOT NULL)::int AS dead
        FROM jobs
      `
      return { orders, riders, money, jobs }
    },
    adminOnly(),
  )
