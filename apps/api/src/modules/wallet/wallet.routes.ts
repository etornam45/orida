import { ApiError, type MomoNetwork } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { env } from '../../config/env'
import { requireIdempotencyKey } from '../../lib/idempotency'
import { isUuid } from '../../lib/ids'
import { checkRateLimit } from '../../lib/rate-limit'
import { newId } from '../../lib/tokens'
import { auth, memberRoles } from '../../plugins/auth'
import * as paymentsService from '../payments/payments.service'
import * as service from './wallet.service'

async function limit(key: string, max: number, windowMs: number): Promise<void> {
  if (!(await checkRateLimit(key, max, windowMs)).allowed) throw ApiError.rateLimited()
}

function requireUuid(id: string): void {
  if (!isUuid(id)) throw new ApiError('TOPUP_NOT_FOUND', 404, 'Top-up not found')
}

function requestHash(value: unknown): string {
  return new Bun.CryptoHasher('sha256').update(JSON.stringify(value)).digest('hex')
}

const network = t.Union([t.Literal('mtn'), t.Literal('telecel'), t.Literal('at')])

const adminParams = t.Object({ id: t.String({ maxLength: 36 }) })

const adjustType = t.Union([t.Literal('bonus'), t.Literal('penalty'), t.Literal('adjustment')])

export const walletRoutes = new Elysia({
  prefix: '/rider/wallet',
  detail: { tags: ['Wallet'] },
})
  .use(auth)
  .get('/', ({ user }) => service.getWallet(user.id), {
    auth: memberRoles,
    detail: { summary: 'Get the rider wallet balance' },
  })
  .get(
    '/ledger',
    async ({ user, query }) => {
      const limitValue = query.limit ?? 20
      const entries = await service.listLedger(user.id, {
        beforeId: query.beforeId,
        limit: limitValue,
      })
      const nextCursor =
        entries.length === limitValue ? String(entries[entries.length - 1]?.id ?? '') : null
      return { entries, nextCursor }
    },
    {
      auth: memberRoles,
      detail: { summary: 'List wallet ledger entries' },
      query: t.Object({
        beforeId: t.Optional(t.Numeric({ minimum: 1 })),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
      }),
    },
  )
  .post(
    '/topups',
    async ({ user, body, headers, set }) => {
      await limit(`wallet:topup:${user.id}`, 5, 60_000)
      const idempotencyKey = requireIdempotencyKey(headers)
      set.status = 202
      return paymentsService.initiateTopup(user.id, {
        amount: body.amount,
        network: body.network as MomoNetwork,
        momoNumber: body.momoNumber,
        idempotencyKey,
        requestHash: requestHash(body),
      })
    },
    {
      auth: memberRoles,
      detail: { summary: 'Start a MoMo wallet top-up' },
      body: t.Object({
        amount: t.Numeric({ minimum: 1, maximum: 1_000_000 }),
        network,
        momoNumber: t.String({ minLength: 10, maxLength: 10 }),
      }),
    },
  )
  .get(
    '/topups/:id',
    ({ user, params }) => {
      requireUuid(params.id)
      return paymentsService.getTopup(user.id, params.id)
    },
    {
      auth: memberRoles,
      detail: { summary: 'Get a top-up status by id' },
      params: t.Object({ id: t.String({ maxLength: 36 }) }),
    },
  )

export const adminWalletRoutes = new Elysia({
  prefix: '/admin/riders',
  detail: { tags: ['Admin'] },
})
  .use(auth)
  .get(
    '/:id/wallet',
    ({ params }) => {
      if (!isUuid(params.id)) throw new ApiError('NOT_FOUND', 404, 'Rider not found')
      return service.getWallet(params.id)
    },
    {
      auth: ['admin'],
      detail: { summary: 'Get a rider wallet as admin' },
      params: adminParams,
    },
  )
  .post(
    '/:id/wallet/cash-topup',
    async ({ params, body, headers, user }) => {
      await limit(`admin:wallet:${user.id}`, 60, 60_000)
      if (!isUuid(params.id)) throw new ApiError('NOT_FOUND', 404, 'Rider not found')
      const key = headers['idempotency-key'] ?? `admin-cash-${newId()}`
      const entry = await service.cashTopup({
        riderId: params.id,
        amount: body.amount,
        note: body.reason,
        createdBy: user.id,
        key,
      })
      return { entry, wallet: await service.getWallet(params.id) }
    },
    {
      auth: ['admin'],
      detail: { summary: 'Record a cash top-up for a rider' },
      params: adminParams,
      body: t.Object({
        amount: t.Numeric({ minimum: 1, maximum: 1_000_000 }),
        reason: t.String({ minLength: 3, maxLength: 500 }),
      }),
    },
  )
  .post(
    '/:id/wallet/adjust',
    async ({ params, body, headers, user }) => {
      await limit(`admin:wallet:${user.id}`, 60, 60_000)
      if (!isUuid(params.id)) throw new ApiError('NOT_FOUND', 404, 'Rider not found')

      const signed =
        body.type === 'penalty'
          ? -Math.abs(body.amount)
          : body.type === 'bonus'
            ? Math.abs(body.amount)
            : body.amount
      if (signed === 0) throw ApiError.validation('amount must be non-zero')

      const key = headers['idempotency-key'] ?? `admin-adjust-${newId()}`
      const entry = await service.adjust({
        riderId: params.id,
        type: body.type,
        amount: signed,
        note: body.reason,
        createdBy: user.id,
        key,
      })
      return { entry, wallet: await service.getWallet(params.id) }
    },
    {
      auth: ['admin'],
      detail: { summary: 'Adjust a rider wallet balance' },
      params: adminParams,
      body: t.Object({
        type: adjustType,
        amount: t.Numeric({ minimum: -1_000_000, maximum: 1_000_000 }),
        reason: t.String({ minLength: 3, maxLength: 500 }),
      }),
    },
  )
  .patch(
    '/:id/credit-limit',
    async ({ params, body, user }) => {
      await limit(`admin:wallet:${user.id}`, 60, 60_000)
      if (!isUuid(params.id)) throw new ApiError('NOT_FOUND', 404, 'Rider not found')
      return service.setCreditLimit({
        riderId: params.id,
        creditLimit: body.creditLimit,
        createdBy: user.id,
      })
    },
    {
      auth: ['admin'],
      detail: { summary: 'Set a rider credit limit' },
      params: adminParams,
      body: t.Object({ creditLimit: t.Numeric({ minimum: 0, maximum: 100_000 }) }),
    },
  )

export const paymentsWebhookRoutes = new Elysia({
  prefix: '/webhooks',
  detail: { tags: ['Webhooks'] },
}).post(
  '/:provider',
  async ({ params, headers, request, set }) => {
    if (!['paystack', 'hubtel', 'dev'].includes(params.provider)) {
      set.status = 404
      return { received: false }
    }
    if (params.provider === 'dev' && env.NODE_ENV === 'production') {
      set.status = 404
      return { received: false }
    }
    const rawBody = await request.text()
    return paymentsService.handleWebhook(
      params.provider,
      new Headers(headers as Record<string, string>),
      rawBody,
    )
  },
  {
    detail: { summary: 'Receive a payment provider webhook' },
    params: t.Object({ provider: t.String({ maxLength: 20 }) }),
  },
)
