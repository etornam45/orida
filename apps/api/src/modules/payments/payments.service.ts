import {
  ApiError,
  type MomoNetwork,
  REALTIME_EVENTS,
  TOPUP_EXPIRE_MS,
  TOPUP_VERIFY_STEPS_MS,
} from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../../db/client'
import { beginIdempotency, saveIdempotency } from '../../lib/idempotency'
import { logger } from '../../lib/logger'
import { newId } from '../../lib/tokens'
import { enqueue } from '../../queue/enqueue'
import * as ordersRepo from '../orders/orders.repo'
import { publishUser } from '../realtime/publish'
import * as walletRepo from '../wallet/wallet.repo'
import * as walletService from '../wallet/wallet.service'
import type { Topup } from '../wallet/wallet.types'
import * as repo from './payments.repo'
import { getTopupConfig } from '../config/app-settings'
import { getPaymentProvider } from './providers'

type Tx = postgres.TransactionSql

export interface InitiateTopupInput {
  amount: number
  network: MomoNetwork
  momoNumber: string
  idempotencyKey: string
  requestHash: string
}

export interface InitiateTopupResult {
  topupId: string
  status: string
}

async function validateTopupInput(input: InitiateTopupInput): Promise<void> {
  const limits = await getTopupConfig()
  if (
    !Number.isSafeInteger(input.amount) ||
    input.amount < limits.min ||
    input.amount > limits.max
  ) {
    throw new ApiError(
      'TOPUP_AMOUNT_INVALID',
      422,
      `amount must be between ${limits.min} and ${limits.max} pesewas`,
      { min: limits.min, max: limits.max },
    )
  }
  if (!/^0[2-5]\d{8}$/.test(input.momoNumber)) {
    throw ApiError.validation('momoNumber must be a valid Ghanaian mobile number')
  }
}

async function markTopupFailed(topupId: string, reason: string): Promise<void> {
  await sql.begin(async (tx) => {
    await walletService.failTopup(tx, { topupId, reason })
  })
  await publishTopupFailed(topupId, reason)
}

async function publishTopupSucceeded(topup: Topup): Promise<void> {
  await publishUser(topup.riderId, REALTIME_EVENTS.topupSucceeded, {
    topupId: topup.id,
    status: topup.status,
    amount: topup.amount,
  })
}

async function publishTopupFailed(topupId: string, reason: string): Promise<void> {
  const topup = await walletRepo.findTopupById(topupId)
  if (!topup) return
  await publishUser(topup.rider_id, REALTIME_EVENTS.topupFailed, {
    topupId,
    status: topup.status,
    reason,
  })
}

export async function initiateTopup(
  riderId: string,
  input: InitiateTopupInput,
): Promise<InitiateTopupResult> {
  await validateTopupInput(input)

  const profile = await ordersRepo.findRiderProfile(riderId)
  if (profile?.status !== 'approved') {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Your rider account is not approved')
  }

  const provider = getPaymentProvider()
  const topupId = newId()
  // Hubtel limits its client reference to 32 characters, which is the top-up id without dashes.
  const providerRef =
    provider.name === 'hubtel'
      ? topupId.replaceAll('-', '')
      : `top_${riderId}_${topupId.replaceAll('-', '')}`

  const begun = await sql.begin(async (tx) => {
    const result = await beginIdempotency(tx, {
      scope: 'topup.create',
      key: input.idempotencyKey,
      requestHash: input.requestHash,
    })
    if (result.kind === 'replay') return { replay: result }
    if (result.kind === 'in_progress') {
      throw new ApiError('CONFLICT', 409, 'A top-up with this Idempotency-Key is in progress')
    }

    await walletRepo.insertTopup(tx, {
      id: topupId,
      riderId,
      amount: input.amount,
      provider: provider.name,
      providerRef,
      momoNetwork: input.network,
      momoNumber: input.momoNumber,
    })
    return { replay: null }
  })

  if (begun.replay) {
    const response = begun.replay.response as InitiateTopupResult
    return response
  }

  let charge: Awaited<ReturnType<typeof provider.chargeMomo>>
  try {
    charge = await provider.chargeMomo({
      amount: input.amount,
      currency: 'GHS',
      network: input.network,
      msisdn: input.momoNumber,
      reference: providerRef,
    })
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Payment provider request failed'
    await markTopupFailed(topupId, reason)
    await saveIdempotency(sql, {
      scope: 'topup.create',
      key: input.idempotencyKey,
      statusCode: 502,
      response: { topupId, status: 'failed', reason },
    })
    throw error
  }

  if (charge.status === 'failed') {
    const reason = charge.message ?? 'The mobile money charge failed'
    await markTopupFailed(topupId, reason)
    const response = { topupId, status: 'failed', reason }
    await saveIdempotency(sql, {
      scope: 'topup.create',
      key: input.idempotencyKey,
      statusCode: 402,
      response,
    })
    return response
  }

  await sql.begin(async (tx) => {
    await walletRepo.updateTopup(tx, {
      id: topupId,
      status: 'pending_approval',
      providerTxnId: charge.providerTxnId ?? null,
    })
    await saveIdempotency(tx, {
      scope: 'topup.create',
      key: input.idempotencyKey,
      statusCode: 202,
      response: { topupId, status: 'pending_approval' },
    })
  })

  await enqueue(
    sql,
    'topup.verify',
    { topupId, step: 0 },
    { key: `topup-verify:${topupId}:0`, delayMs: TOPUP_VERIFY_STEPS_MS[0] },
  )

  if (provider.name === 'dev') {
    await verifyTopup(topupId, 0)
    const updated = await walletRepo.findTopupById(topupId)
    const response = { topupId, status: updated?.status ?? 'pending_approval' }
    await saveIdempotency(sql, {
      scope: 'topup.create',
      key: input.idempotencyKey,
      statusCode: 202,
      response,
    })
    return response
  }

  return { topupId, status: 'pending_approval' }
}

export async function getTopup(riderId: string, topupId: string): Promise<Topup> {
  const topup = await walletRepo.findTopupById(topupId)
  if (!topup || topup.rider_id !== riderId) {
    throw new ApiError('TOPUP_NOT_FOUND', 404, 'Top-up not found')
  }
  return walletRepo.toTopup(topup)
}

export async function verifyTopup(topupId: string, step: number): Promise<void> {
  const topup = await walletRepo.findTopupById(topupId)
  if (!topup) return
  if (topup.status !== 'initiated' && topup.status !== 'pending_approval') return

  const provider = getPaymentProvider(topup.provider)

  let status: 'succeeded' | 'failed' | 'pending'
  try {
    status = await provider.verify(topup.provider_ref)
  } catch (error) {
    logger.warn('payments.verify_failed', { topupId, error: String(error) })
    status = 'pending'
  }

  if (status === 'succeeded') {
    const result = await sql.begin(async (tx) =>
      walletService.creditTopup(tx, { topupId: topup.id }),
    )
    if (result) {
      await walletService.publishWallet(result.topup.riderId, result.entry)
      await publishTopupSucceeded(result.topup)
    }
    return
  }

  if (status === 'failed') {
    const reason = 'The mobile money payment failed'
    await markTopupFailed(topup.id, reason)
    return
  }

  const age = Date.now() - new Date(topup.created_at).getTime()
  if (age >= TOPUP_EXPIRE_MS) {
    await sql.begin(async (tx) => walletService.expireTopup(tx, topup.id))
    await publishTopupFailed(topup.id, 'Top-up expired before approval')
    return
  }

  const nextStep = Math.min(step + 1, TOPUP_VERIFY_STEPS_MS.length - 1)
  await enqueue(
    sql,
    'topup.verify',
    { topupId: topup.id, step: nextStep },
    {
      key: `topup-verify:${topup.id}:${nextStep}`,
      delayMs: TOPUP_VERIFY_STEPS_MS[nextStep],
    },
  )
}

export async function handleWebhook(
  providerName: string,
  headers: Headers,
  rawBody: string,
): Promise<{ received: boolean; duplicate?: boolean }> {
  const provider = getPaymentProvider(providerName)
  if (provider.name !== providerName) {
    throw new ApiError('WEBHOOK_SIGNATURE_INVALID', 401, 'Unknown webhook provider')
  }

  const event = await provider.parseWebhook({ headers, rawBody })
  if (!event) {
    throw new ApiError('WEBHOOK_SIGNATURE_INVALID', 401, 'Invalid webhook signature or payload')
  }

  const outcome = await sql.begin(async (tx: Tx) => {
    const inserted = await repo.insertWebhookEvent(tx, {
      provider: event.provider,
      eventId: event.eventId,
      payload: event.raw,
    })
    if (!inserted) return { duplicate: true as const }

    const topup = await walletRepo.findTopupByProviderRef(event.reference)
    let credited: Awaited<ReturnType<typeof walletService.creditTopup>> = null
    let failed: Topup | null = null

    if (topup) {
      if (event.amount !== undefined && event.amount !== Number(topup.amount)) {
        failed = await walletService.failTopup(tx, {
          topupId: topup.id,
          reason: 'Webhook amount did not match the top-up amount',
        })
      } else if (event.type === 'topup.succeeded') {
        credited = await walletService.creditTopup(tx, {
          topupId: topup.id,
          providerTxnId: event.providerTxnId ?? null,
        })
      } else {
        failed = await walletService.failTopup(tx, {
          topupId: topup.id,
          reason: event.failureReason ?? 'Payment failed',
        })
      }
    }

    await repo.markWebhookProcessed(tx, inserted.id)
    return { duplicate: false as const, credited, failed }
  })

  if (outcome.duplicate) return { received: true, duplicate: true }

  if (outcome.credited) {
    await walletService.publishWallet(outcome.credited.topup.riderId, outcome.credited.entry)
    await publishTopupSucceeded(outcome.credited.topup)
  } else if (outcome.failed) {
    await publishTopupFailed(outcome.failed.id, outcome.failed.failureReason ?? 'Payment failed')
  }

  return { received: true }
}
