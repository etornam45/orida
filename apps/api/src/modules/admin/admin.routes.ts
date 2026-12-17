import { ApiError, normalizePhone, PhoneError, type UserRole } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { sql } from '../../db/client'
import { isUuid } from '../../lib/ids'
import { presignGet } from '../../lib/s3'
import { newId } from '../../lib/tokens'
import { auth } from '../../plugins/auth'
import * as authService from '../auth/auth.service'
import * as ordersService from '../orders/orders.service'

const otpExpiryBody = t.Object({
  expiresInMinutes: t.Numeric({ minimum: 1, maximum: 43200 }),
})

const idParams = t.Object({ id: t.String({ maxLength: 64 }) })
const pageQuery = t.Object({
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  offset: t.Optional(t.Numeric({ minimum: 0, maximum: 100_000 })),
  q: t.Optional(t.String({ maxLength: 80 })),
})
const limitQuery = t.Composite([
  pageQuery,
  t.Object({ before: t.Optional(t.String({ maxLength: 64 })) }),
])

function likeTerm(q: string | undefined): string | null {
  const trimmed = q?.trim()
  return trimmed ? `%${trimmed}%` : null
}

function pageOf(query: { limit?: number; offset?: number }) {
  return { limit: query.limit ?? 10, offset: query.offset ?? 0 }
}

/**
 * Elysia drops CORS headers when a handler returns a raw postgres.js result, which breaks
 * browser clients such as the admin panel. A plain array keeps them.
 */
async function plain<T extends object>(query: PromiseLike<T[]>): Promise<T[]> {
  return [...(await query)]
}

/** Signs a user out everywhere. Their access token still works until it expires. */
async function revokeSessions(userId: string): Promise<void> {
  await sql`UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = ${userId} AND revoked_at IS NULL`
}

function adminOnly() {
  return { auth: ['admin'] as UserRole[] }
}

export const adminRoutes = new Elysia({ prefix: '/admin', detail: { tags: ['Admin'] } })
  .use(auth)
  .get(
    '/riders',
    async ({ query }) => {
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const status = query.status ?? null
      const before = query.before ?? null
      const filter = sql`
        FROM rider_profiles rp
        JOIN users u ON u.id = rp.user_id
        WHERE (${status}::text IS NULL OR rp.status = ${status})
          AND (${before}::timestamptz IS NULL OR u.created_at < ${before}::timestamptz)
          AND (
            ${term}::text IS NULL
            OR u.full_name ILIKE ${term}
            OR u.phone_e164 ILIKE ${term}
            OR replace(u.phone_e164, '+233', '0') ILIKE ${term}
          )
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT rp.user_id, u.full_name, u.phone_e164, rp.status, rp.is_online,
          u.rating_avg, rp.completed_count, u.created_at
        ${filter}
        ORDER BY u.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List rider applications and profiles' },
      query: t.Composite([
        limitQuery,
        t.Object({ status: t.Optional(t.String({ maxLength: 20 })) }),
      ]),
    },
  )
  .get(
    '/riders/:id',
    async ({ params }) => {
      const [rider] = await sql`
        SELECT rp.user_id, u.full_name, u.phone_e164, rp.status, rp.is_online,
          u.rating_avg, rp.completed_count, rp.cancel_count, u.created_at,
          rp.last_seen_at, rp.approved_at,
          a.balance::float8 AS wallet_balance, a.credit_limit::float8 AS wallet_credit_limit,
          a.status AS wallet_status
        FROM rider_profiles rp
        JOIN users u ON u.id = rp.user_id
        LEFT JOIN rider_accounts a ON a.rider_id = rp.user_id
        WHERE rp.user_id = ${params.id}
      `
      if (!rider) throw ApiError.notFound('Rider not found')

      const [vehicle] = await sql`
        SELECT plate_no, make_model, color, has_box
        FROM vehicles WHERE rider_id = ${params.id}
        ORDER BY plate_no LIMIT 1
      `
      const documents = await plain(sql<
        {
          id: string
          type: string
          verified: boolean
          expires_on: string | null
          storage_key: string
        }[]
      >`
        SELECT id, type, verified, expires_on, storage_key
        FROM rider_documents WHERE rider_id = ${params.id}
        ORDER BY created_at
      `)
      const orders = await plain(sql`
        SELECT id, short_code, status, pickup_text, dropoff_text, created_at
        FROM orders WHERE rider_id = ${params.id}
        ORDER BY created_at DESC LIMIT 8
      `)
      const ledger = await plain(sql`
        SELECT id, type, amount, balance_after, note, created_at
        FROM ledger_entries WHERE rider_id = ${params.id}
        ORDER BY id DESC LIMIT 8
      `)

      return {
        ...rider,
        vehicle: vehicle ?? null,
        documents: documents.map(({ storage_key, ...document }) => ({
          ...document,
          kind: storage_key.toLowerCase().endsWith('.pdf') ? 'pdf' : 'image',
          url: presignGet(storage_key).url,
        })),
        orders,
        ledger,
      }
    },
    {
      ...adminOnly(),
      detail: { summary: 'Get rider detail with documents and recent activity' },
      params: idParams,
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
    {
      ...adminOnly(),
      detail: { summary: 'Approve a pending rider application' },
      params: idParams,
    },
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
      detail: { summary: 'Reject a pending rider application' },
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
      detail: { summary: 'Suspend a rider' },
      params: idParams,
      body: t.Object({ reason: t.Optional(t.String({ maxLength: 500 })) }),
    },
  )
  .post(
    '/riders/:id/documents/:documentId',
    async ({ params, body }) => {
      if (!isUuid(params.id) || !isUuid(params.documentId)) {
        throw ApiError.notFound('Document not found')
      }
      const rows = await sql`
        UPDATE rider_documents
        SET verified = ${body.verified}
        WHERE id = ${params.documentId} AND rider_id = ${params.id}
        RETURNING id, type, verified, expires_on
      `
      if (!rows[0]) throw ApiError.notFound('Document not found')
      return rows[0]
    },
    {
      ...adminOnly(),
      detail: { summary: 'Verify or unverify a rider document' },
      params: t.Object({
        id: t.String({ maxLength: 64 }),
        documentId: t.String({ maxLength: 64 }),
      }),
      body: t.Object({ verified: t.Boolean() }),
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
      detail: { summary: 'Create an order on behalf of a customer' },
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
  .post(
    '/users',
    async ({ body, set }) => {
      let phone: string
      try {
        phone = normalizePhone(body.phone)
      } catch (error) {
        if (error instanceof PhoneError) throw ApiError.validation(error.message)
        throw error
      }

      const fullName = body.fullName?.trim()
      if (fullName !== undefined && fullName.length < 2) {
        throw ApiError.validation('Name must be at least 2 characters')
      }

      const [existing] = await sql<{ id: string }[]>`
        SELECT id FROM users WHERE phone_e164 = ${phone} LIMIT 1
      `
      if (existing) throw ApiError.validation('A user with this phone already exists')

      const id = newId()
      const role = body.role ?? 'customer'
      await sql`
        INSERT INTO users (id, phone_e164, full_name, role, signup_channel)
        VALUES (
          ${id},
          ${phone},
          ${fullName ?? null},
          ${role}::user_role,
          'admin'
        )
      `

      const otp = await authService.issueAdminOtp(phone, body.expiresInMinutes)
      set.status = 201
      return { id, code: otp.code, expiresAt: otp.expiresAt }
    },
    {
      ...adminOnly(),
      detail: { summary: 'Create a user and issue a login OTP' },
      body: t.Object({
        phone: t.String({ minLength: 7, maxLength: 20 }),
        fullName: t.Optional(t.String({ maxLength: 120 })),
        role: t.Optional(t.Union([t.Literal('customer'), t.Literal('admin')])),
        expiresInMinutes: t.Numeric({ minimum: 1, maximum: 43200 }),
      }),
    },
  )
  .get(
    '/users',
    async ({ query }) => {
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const role = query.role ?? null
      const blocked = query.blocked === 'yes' ? true : query.blocked === 'no' ? false : null
      const filter = sql`
        FROM users u
        WHERE (${role}::text IS NULL OR u.role::text = ${role})
          AND (${blocked}::boolean IS NULL OR u.is_blocked = ${blocked}::boolean)
          AND (
            ${term}::text IS NULL
            OR u.full_name ILIKE ${term}
            OR u.phone_e164 ILIKE ${term}
            OR replace(u.phone_e164, '+233', '0') ILIKE ${term}
          )
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT u.id, u.full_name, u.phone_e164, u.role, u.is_blocked, u.rating_avg,
          u.signup_channel, u.created_at,
          EXISTS (SELECT 1 FROM rider_profiles rp WHERE rp.user_id = u.id) AS is_rider
        ${filter}
        ORDER BY u.created_at DESC, u.id
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List users' },
      query: t.Composite([
        pageQuery,
        t.Object({
          role: t.Optional(t.Union([t.Literal('customer'), t.Literal('admin')])),
          blocked: t.Optional(t.Union([t.Literal('yes'), t.Literal('no')])),
        }),
      ]),
    },
  )
  .get(
    '/users/:id',
    async ({ params }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      const [user] = await sql`
        SELECT u.id, u.full_name, u.phone_e164, u.role, u.is_blocked, u.blocked_until,
          u.blocked_reason, u.strike_count, u.rating_avg, u.rating_count, u.signup_channel,
          u.language, u.created_at,
          rp.status AS rider_status
        FROM users u
        LEFT JOIN rider_profiles rp ON rp.user_id = u.id
        WHERE u.id = ${params.id}
      `
      if (!user) throw ApiError.notFound('User not found')

      const [counts] = await sql`
        SELECT count(*)::int AS sent,
          count(*) FILTER (WHERE status IN ('delivered','completed'))::int AS delivered,
          count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
        FROM orders WHERE customer_id = ${params.id}
      `
      const orders = await plain(sql`
        SELECT id, short_code, status, pickup_text, dropoff_text, created_at
        FROM orders WHERE customer_id = ${params.id}
        ORDER BY created_at DESC LIMIT 8
      `)

      return { ...user, counts, orders }
    },
    {
      ...adminOnly(),
      detail: { summary: 'Get user detail with recent orders' },
      params: idParams,
    },
  )
  .patch(
    '/users/:id',
    async ({ params, body, user }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      if (body.role && params.id === user.id) {
        throw ApiError.forbidden('You cannot change your own role')
      }
      const fullName = body.fullName === undefined ? null : body.fullName.trim()
      if (fullName !== null && fullName.length < 2) {
        throw ApiError.validation('Name must be at least 2 characters')
      }
      if (fullName === null && !body.role) throw ApiError.validation('Nothing to update')

      const rows = await sql`
        UPDATE users SET
          full_name = COALESCE(${fullName}::text, full_name),
          role = COALESCE(${body.role ?? null}::user_role, role),
          updated_at = now()
        WHERE id = ${params.id}
        RETURNING id, full_name, role
      `
      if (!rows[0]) throw ApiError.notFound('User not found')
      // A new role only reaches the app when the access token is renewed, so end the sessions.
      if (body.role) await revokeSessions(params.id)
      return rows[0]
    },
    {
      ...adminOnly(),
      detail: { summary: 'Update a user name or role' },
      params: idParams,
      body: t.Object({
        fullName: t.Optional(t.String({ maxLength: 120 })),
        role: t.Optional(t.Union([t.Literal('customer'), t.Literal('admin')])),
      }),
    },
  )
  .post(
    '/users/:id/block',
    async ({ params, body, user }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      if (params.id === user.id) throw ApiError.forbidden('You cannot block your own account')
      const reason = body.reason.trim()
      if (reason.length < 3) throw ApiError.validation('Give a reason for blocking')

      const rows = await sql`
        UPDATE users
        SET is_blocked = true, blocked_reason = ${reason}, updated_at = now()
        WHERE id = ${params.id}
        RETURNING id, is_blocked
      `
      if (!rows[0]) throw ApiError.notFound('User not found')
      await revokeSessions(params.id)
      return rows[0]
    },
    {
      ...adminOnly(),
      detail: { summary: 'Block a user account' },
      params: idParams,
      body: t.Object({ reason: t.String({ minLength: 3, maxLength: 500 }) }),
    },
  )
  .post(
    '/users/:id/unblock',
    async ({ params }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      const rows = await sql`
        UPDATE users
        SET is_blocked = false, blocked_until = NULL, blocked_reason = NULL, updated_at = now()
        WHERE id = ${params.id}
        RETURNING id, is_blocked
      `
      if (!rows[0]) throw ApiError.notFound('User not found')
      return rows[0]
    },
    {
      ...adminOnly(),
      detail: { summary: 'Unblock a user account' },
      params: idParams,
    },
  )
  .get(
    '/users/:id/otp',
    async ({ params }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      const [user] = await sql<{ phone_e164: string; is_blocked: boolean }[]>`
        SELECT phone_e164, is_blocked FROM users WHERE id = ${params.id}
      `
      if (!user) throw ApiError.notFound('User not found')
      if (user.is_blocked) throw ApiError.forbidden('This account is blocked')

      const otp = await authService.peekLiveOtp(user.phone_e164)
      return {
        id: params.id,
        code: otp?.code ?? null,
        expiresAt: otp?.expiresAt ?? null,
      }
    },
    {
      ...adminOnly(),
      detail: { summary: 'Show the current live login OTP for a user, if any' },
      params: idParams,
    },
  )
  .post(
    '/users/:id/otp',
    async ({ params, body }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      const [user] = await sql<{ phone_e164: string; is_blocked: boolean }[]>`
        SELECT phone_e164, is_blocked FROM users WHERE id = ${params.id}
      `
      if (!user) throw ApiError.notFound('User not found')
      if (user.is_blocked) throw ApiError.forbidden('This account is blocked')

      const otp = await authService.issueAdminOtp(user.phone_e164, body.expiresInMinutes)
      return { id: params.id, code: otp.code, expiresAt: otp.expiresAt }
    },
    {
      ...adminOnly(),
      detail: { summary: 'Issue a login OTP for an existing user' },
      params: idParams,
      body: otpExpiryBody,
    },
  )
  .post(
    '/users/:id/otp/sms',
    async ({ params, body }) => {
      if (!isUuid(params.id)) throw ApiError.notFound('User not found')
      const [user] = await sql<{ phone_e164: string; is_blocked: boolean }[]>`
        SELECT phone_e164, is_blocked FROM users WHERE id = ${params.id}
      `
      if (!user) throw ApiError.notFound('User not found')
      if (user.is_blocked) throw ApiError.forbidden('This account is blocked')

      return authService.sendAdminOtpSms(user.phone_e164, body.code)
    },
    {
      ...adminOnly(),
      detail: { summary: 'Send an already-issued login OTP by SMS' },
      params: idParams,
      body: t.Object({ code: t.String({ minLength: 6, maxLength: 6 }) }),
    },
  )
  .post(
    '/orders/:id/cancel',
    async ({ params, body, user }) => {
      const detail = await ordersService.adminCancelOrder(user, params.id, body.reason)
      return { id: detail.id, status: detail.status }
    },
    {
      ...adminOnly(),
      detail: { summary: 'Cancel an order as admin' },
      params: idParams,
      body: t.Object({ reason: t.String({ minLength: 3, maxLength: 500 }) }),
    },
  )
  .get(
    '/orders',
    async ({ query }) => {
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const status = query.status ?? null
      const before = query.before ?? null
      const filter = sql`
        FROM orders o
        LEFT JOIN users cu ON cu.id = o.customer_id
        LEFT JOIN users ru ON ru.id = o.rider_id
        WHERE (${status}::text IS NULL OR o.status = ${status})
          AND (${before}::timestamptz IS NULL OR o.created_at < ${before}::timestamptz)
          AND (
            ${term}::text IS NULL
            OR o.short_code ILIKE ${term}
            OR o.pickup_text ILIKE ${term}
            OR o.dropoff_text ILIKE ${term}
            OR cu.full_name ILIKE ${term}
            OR ru.full_name ILIKE ${term}
          )
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT o.id, o.short_code, o.status, o.channel, o.pickup_text, o.dropoff_text,
          o.distance_m, o.proposed_price, o.agreed_price, o.platform_fee,
          o.customer_id, cu.full_name AS customer_name, cu.phone_e164 AS customer_phone,
          o.rider_id, ru.full_name AS rider_name,
          o.created_at, o.confirmed_at, o.delivered_at
        ${filter}
        ORDER BY o.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List orders' },
      query: t.Composite([
        limitQuery,
        t.Object({ status: t.Optional(t.String({ maxLength: 20 })) }),
      ]),
    },
  )
  .get(
    '/disputes',
    async ({ query }) => {
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const status = query.status ?? null
      const filter = sql`
        FROM disputes d
        JOIN orders o ON o.id = d.order_id
        WHERE (${status}::text IS NULL OR d.status = ${status})
          AND (
            ${term}::text IS NULL
            OR o.short_code ILIKE ${term}
            OR d.reason ILIKE ${term}
          )
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT d.*, o.short_code
        ${filter}
        ORDER BY d.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List disputes' },
      query: t.Composite([
        pageQuery,
        t.Object({ status: t.Optional(t.String({ maxLength: 20 })) }),
      ]),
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
      detail: { summary: 'Resolve or reject an open dispute' },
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
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const riderId = query.riderId ?? null
      const filter = sql`
        FROM ledger_entries le
        LEFT JOIN users u ON u.id = le.rider_id
        WHERE (${riderId}::uuid IS NULL OR le.rider_id = ${riderId}::uuid)
          AND (
            ${term}::text IS NULL
            OR u.full_name ILIKE ${term}
            OR le.type::text ILIKE ${term}
            OR le.note ILIKE ${term}
          )
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT le.*, u.full_name
        ${filter}
        ORDER BY le.id DESC
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List wallet ledger entries' },
      query: t.Composite([
        pageQuery,
        t.Object({ riderId: t.Optional(t.String({ maxLength: 36 })) }),
      ]),
    },
  )
  .get(
    '/jobs',
    async ({ query }) => {
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const status = query.status ?? 'dead'
      const filter = sql`
        FROM jobs
        WHERE (${status} = 'all' OR (${status} = 'dead' AND failed_at IS NOT NULL))
          AND (
            ${term}::text IS NULL
            OR task ILIKE ${term}
            OR last_error ILIKE ${term}
          )
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT id, task, payload, run_at, attempts, max_attempts, last_error, failed_at, created_at
        ${filter}
        ORDER BY id DESC
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List background jobs' },
      query: t.Composite([
        pageQuery,
        t.Object({ status: t.Optional(t.String({ maxLength: 10 })) }),
      ]),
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
    {
      ...adminOnly(),
      detail: { summary: 'Retry a dead background job' },
      params: idParams,
    },
  )
  .delete(
    '/jobs/:id',
    async ({ params, set }) => {
      const rows = await sql`DELETE FROM jobs WHERE id = ${params.id}::bigint RETURNING id`
      if (!rows[0]) throw ApiError.notFound('Job not found')
      set.status = 204
    },
    {
      ...adminOnly(),
      detail: { summary: 'Delete a background job' },
      params: idParams,
    },
  )
  .get(
    '/config',
    async ({ query }) => {
      const { limit, offset } = pageOf(query)
      const term = likeTerm(query.q)
      const filter = sql`
        FROM app_config
        WHERE ${term}::text IS NULL OR key ILIKE ${term}
      `
      const [count] = await sql<{ total: number }[]>`SELECT count(*)::int AS total ${filter}`
      const rows = await plain(sql`
        SELECT key, value, updated_by, updated_at
        ${filter}
        ORDER BY key
        LIMIT ${limit} OFFSET ${offset}
      `)
      return { rows, total: count?.total ?? 0 }
    },
    {
      ...adminOnly(),
      detail: { summary: 'List app config keys' },
      query: pageQuery,
    },
  )
  .put(
    '/config/:id',
    async ({ params, body, user }) => {
      return plain(sql`
        INSERT INTO app_config (key, value, updated_by, updated_at)
        VALUES (${params.id}, ${JSON.stringify(body.value)}::jsonb, ${user.id}, now())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
        RETURNING key, value, updated_at
      `)
    },
    {
      ...adminOnly(),
      detail: { summary: 'Upsert an app config value' },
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
          count(*) FILTER (WHERE status = 'completed')::int AS completed,
          count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
          count(*) FILTER (WHERE status = 'expired')::int AS expired,
          count(*) FILTER (WHERE status = 'disputed')::int AS disputed,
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
    { ...adminOnly(), detail: { summary: 'Get live ops stats snapshot' } },
  )
  .get(
    '/stats/series',
    async ({ query }) => {
      const days = query.days ?? 30
      // One row per calendar day, oldest first, with zeros on days without activity.
      // Money is in pesewas; float8 keeps large sums as JSON numbers.
      return plain(sql`
        WITH days AS (
          SELECT generate_series(current_date - (${days}::int - 1), current_date, interval '1 day')::date AS day
        ),
        created AS (
          SELECT created_at::date AS day, count(*)::int AS n
          FROM orders WHERE created_at >= current_date - (${days}::int - 1)
          GROUP BY 1
        ),
        delivered AS (
          SELECT delivered_at::date AS day, count(*)::int AS n,
            COALESCE(sum(agreed_price), 0)::float8 AS gmv,
            COALESCE(sum(platform_fee), 0)::float8 AS fees
          FROM orders WHERE delivered_at >= current_date - (${days}::int - 1)
          GROUP BY 1
        ),
        cancelled AS (
          SELECT cancelled_at::date AS day, count(*)::int AS n
          FROM orders WHERE cancelled_at >= current_date - (${days}::int - 1)
          GROUP BY 1
        ),
        approved AS (
          SELECT approved_at::date AS day, count(*)::int AS n
          FROM rider_profiles WHERE approved_at >= current_date - (${days}::int - 1)
          GROUP BY 1
        )
        SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
          COALESCE(created.n, 0) AS created,
          COALESCE(delivered.n, 0) AS delivered,
          COALESCE(cancelled.n, 0) AS cancelled,
          COALESCE(delivered.gmv, 0) AS gmv,
          COALESCE(delivered.fees, 0) AS fees,
          COALESCE(approved.n, 0) AS riders_approved
        FROM days
        LEFT JOIN created ON created.day = days.day
        LEFT JOIN delivered ON delivered.day = days.day
        LEFT JOIN cancelled ON cancelled.day = days.day
        LEFT JOIN approved ON approved.day = days.day
        ORDER BY days.day
      `)
    },
    {
      ...adminOnly(),
      detail: { summary: 'Get daily ops stats time series' },
      query: t.Object({ days: t.Optional(t.Numeric({ minimum: 1, maximum: 90 })) }),
    },
  )
