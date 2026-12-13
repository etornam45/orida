import { type AccountStatus, ApiError, type LedgerEntryType, REALTIME_EVENTS } from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../../db/client'
import { getWalletConfig } from '../config/app-settings'
import { logger } from '../../lib/logger'
import { publishUser } from '../realtime/publish'
import * as repo from './wallet.repo'
import type { LedgerEntry, Topup, WalletSnapshot } from './wallet.types'

type Tx = postgres.TransactionSql

const DAY_MS = 24 * 60 * 60 * 1000

function asDate(value: Date | string | null): Date | null {
  return value ? new Date(value) : null
}

async function toSnapshot(row: repo.AccountRow): Promise<WalletSnapshot> {
  const wallet = await getWalletConfig()
  const balance = Number(row.balance)
  const creditLimit = Number(row.credit_limit)
  const negativeSince = row.negative_since ? new Date(row.negative_since) : null

  return {
    riderId: row.rider_id,
    balance,
    creditLimit,
    available: balance + creditLimit,
    status: row.status,
    negativeSince: negativeSince?.toISOString() ?? null,
    minOnlineAvailable: wallet.minOnlineAvailable,
    dunning: {
      restrictAfterDays: wallet.restrictAfterDays,
      blockAfterDays: wallet.blockAfterDays,
      restrictAt: negativeSince
        ? new Date(negativeSince.getTime() + wallet.restrictAfterDays * DAY_MS).toISOString()
        : null,
      blockAt: negativeSince
        ? new Date(negativeSince.getTime() + wallet.blockAfterDays * DAY_MS).toISOString()
        : null,
    },
  }
}

export async function ensureAccount(riderId: string): Promise<void> {
  await sql.begin(async (tx) => {
    await repo.ensureAccount(tx, riderId)
  })
}

export async function getWallet(riderId: string): Promise<WalletSnapshot> {
  let account = await repo.findAccount(riderId)
  if (!account) {
    await ensureAccount(riderId)
    account = await repo.findAccount(riderId)
  }
  if (!account) throw ApiError.notFound('Wallet not found')
  return await toSnapshot(account)
}

export async function listLedger(
  riderId: string,
  input: { beforeId?: number; limit: number },
): Promise<LedgerEntry[]> {
  await ensureAccount(riderId)
  return repo.listLedger(riderId, input)
}

export async function listTopups(
  riderId: string,
  input: { before?: Date; limit: number },
): Promise<Topup[]> {
  return repo.listTopups(riderId, input)
}

export async function assertCanAfford(riderId: string, amount: number): Promise<void> {
  const wallet = await getWallet(riderId)
  assertWalletUsable(wallet, amount)
}

export async function assertCanGoOnline(riderId: string): Promise<void> {
  const wallet = await getWallet(riderId)
  if (wallet.status === 'blocked') {
    throw new ApiError('WALLET_BLOCKED', 403, 'Your wallet is blocked. Contact Orida support.')
  }
  if (wallet.status === 'restricted') {
    throw new ApiError(
      'WALLET_RESTRICTED',
      403,
      'Your wallet is restricted. Top up to settle the amount owed.',
      {
        balance: wallet.balance,
        owed: Math.max(0, -wallet.balance),
      },
    )
  }
  if (wallet.available < wallet.minOnlineAvailable) {
    throw new ApiError('INSUFFICIENT_BALANCE', 402, 'Top up your wallet to go online', {
      required: wallet.minOnlineAvailable,
      available: wallet.available,
    })
  }
}

function assertWalletUsable(wallet: WalletSnapshot, amount: number): void {
  if (wallet.status === 'blocked') {
    throw new ApiError('WALLET_BLOCKED', 403, 'Your wallet is blocked. Contact Orida support.', {
      balance: wallet.balance,
      creditLimit: wallet.creditLimit,
    })
  }
  if (wallet.available < amount) {
    throw new ApiError(
      'INSUFFICIENT_BALANCE',
      402,
      'Insufficient wallet balance for this order fee. Please top up.',
      { required: amount, available: wallet.available, balance: wallet.balance },
    )
  }
}

export interface FeeAccrual {
  entry: LedgerEntry
  balance: number
}

/**
 * Debits the rider's commission at confirmation. Must run in the same
 * transaction as the order/match transition. Idempotent by `fee:<orderId>`.
 */
export async function accrueFee(
  tx: Tx,
  input: { riderId: string; orderId: string; fee: number; note?: string },
): Promise<FeeAccrual> {
  if (!Number.isSafeInteger(input.fee) || input.fee <= 0) {
    throw ApiError.validation('Platform fee must be a positive integer in pesewas')
  }

  const existing = await repo.findLedgerByIdempotencyKeyForUpdate(tx, `fee:${input.orderId}`)
  if (existing) {
    if (existing.rider_id !== input.riderId) {
      throw new ApiError('CONFLICT', 409, 'This order fee was already charged to another rider')
    }
    return { entry: repo.toLedgerEntry(existing), balance: Number(existing.balance_after) }
  }

  const account = await repo.ensureAccount(tx, input.riderId)
  const balance = Number(account.balance)
  const creditLimit = Number(account.credit_limit)
  assertWalletUsable(
    {
      riderId: account.rider_id,
      balance,
      creditLimit,
      available: balance + creditLimit,
      status: account.status,
      negativeSince: null,
      minOnlineAvailable: (await getWalletConfig()).minOnlineAvailable,
      dunning: { restrictAfterDays: 0, blockAfterDays: 0, restrictAt: null, blockAt: null },
    },
    input.fee,
  )

  const balanceAfter = balance - input.fee
  const inserted = await repo.insertLedgerEntry(tx, {
    riderId: input.riderId,
    type: 'fee_accrual',
    amount: -input.fee,
    balanceAfter,
    orderId: input.orderId,
    idempotencyKey: `fee:${input.orderId}`,
    note: input.note ?? 'Platform commission',
  })

  if (!inserted) {
    const raced = await repo.findLedgerByIdempotencyKeyForUpdate(tx, `fee:${input.orderId}`)
    if (!raced) throw new ApiError('CONFLICT', 409, 'Fee could not be recorded')
    return { entry: repo.toLedgerEntry(raced), balance: Number(raced.balance_after) }
  }

  await repo.updateAccount(tx, input.riderId, {
    balance: balanceAfter,
    negativeSince: balanceAfter < 0 ? (asDate(account.negative_since) ?? new Date()) : null,
  })

  return { entry: repo.toLedgerEntry(inserted), balance: balanceAfter }
}

export async function reverseFee(
  tx: Tx,
  input: { orderId: string; note?: string; createdBy?: string | null },
): Promise<LedgerEntry | null> {
  const fee = await repo.findFeeEntry(input.orderId)
  if (!fee) return null

  const existing = await repo.findLedgerByIdempotencyKeyForUpdate(tx, `rev:${input.orderId}`)
  if (existing) return repo.toLedgerEntry(existing)

  const account = await repo.ensureAccount(tx, fee.rider_id)
  const balance = Number(account.balance)
  const balanceAfter = balance + Number(fee.amount) * -1

  const inserted = await repo.insertLedgerEntry(tx, {
    riderId: fee.rider_id,
    type: 'fee_reversal',
    amount: Math.abs(Number(fee.amount)),
    balanceAfter,
    orderId: input.orderId,
    idempotencyKey: `rev:${input.orderId}`,
    note: input.note ?? 'Platform fee reversed',
    createdBy: input.createdBy ?? null,
  })
  if (!inserted) return null

  const nextStatus: AccountStatus =
    account.status === 'restricted' && balanceAfter >= 0 ? 'active' : account.status
  await repo.updateAccount(tx, fee.rider_id, {
    balance: balanceAfter,
    negativeSince: balanceAfter >= 0 ? null : asDate(account.negative_since),
    status: nextStatus,
  })

  return repo.toLedgerEntry(inserted)
}

export async function creditTopup(
  tx: Tx,
  input: { topupId: string; providerTxnId?: string | null },
): Promise<{ topup: Topup; entry: LedgerEntry; balance: number } | null> {
  const topup = await repo.findTopupByIdForUpdate(tx, input.topupId)
  if (!topup) throw new ApiError('TOPUP_NOT_FOUND', 404, 'Top-up not found')
  if (topup.status === 'succeeded') return null
  if (topup.status === 'failed' || topup.status === 'expired') {
    logger.warn('wallet.topup_credit_ignored', { topupId: topup.id, status: topup.status })
    return null
  }

  const account = await repo.ensureAccount(tx, topup.rider_id)
  const balance = Number(account.balance)
  const amount = Number(topup.amount)
  const balanceAfter = balance + amount

  const entry = await repo.insertLedgerEntry(tx, {
    riderId: topup.rider_id,
    type: 'topup',
    amount,
    balanceAfter,
    topupId: topup.id,
    idempotencyKey: `topup:${topup.id}`,
    note: `${topup.provider} top-up`,
  })

  const updated = await repo.updateTopup(tx, {
    id: topup.id,
    status: 'succeeded',
    providerTxnId: input.providerTxnId ?? topup.provider_txn_id,
  })

  if (entry) {
    await repo.updateAccount(tx, topup.rider_id, {
      balance: balanceAfter,
      negativeSince: balanceAfter >= 0 ? null : asDate(account.negative_since),
      status: account.status === 'restricted' && balanceAfter >= 0 ? 'active' : account.status,
    })
  }

  if (!entry) return null
  return { topup: repo.toTopup(updated), entry: repo.toLedgerEntry(entry), balance: balanceAfter }
}

export async function failTopup(
  tx: Tx,
  input: { topupId: string; reason: string },
): Promise<Topup | null> {
  const topup = await repo.findTopupByIdForUpdate(tx, input.topupId)
  if (!topup) return null
  if (topup.status === 'succeeded') return null
  const updated = await repo.updateTopup(tx, {
    id: topup.id,
    status: 'failed',
    failureReason: input.reason,
  })
  return repo.toTopup(updated)
}

export async function expireTopup(tx: Tx, topupId: string): Promise<Topup | null> {
  const topup = await repo.findTopupByIdForUpdate(tx, topupId)
  if (!topup || topup.status === 'succeeded') return null
  if (topup.status !== 'initiated' && topup.status !== 'pending_approval') return null
  const updated = await repo.updateTopup(tx, {
    id: topup.id,
    status: 'expired',
    failureReason: 'Top-up was not confirmed in time',
  })
  return repo.toTopup(updated)
}

export async function manualEntry(
  tx: Tx,
  input: {
    riderId: string
    type: Exclude<LedgerEntryType, 'fee_accrual' | 'fee_reversal' | 'topup'>
    amount: number
    note: string
    createdBy: string
    idempotencyKey: string
  },
): Promise<LedgerEntry> {
  if (!Number.isSafeInteger(input.amount) || input.amount === 0) {
    throw ApiError.validation('amount must be a non-zero integer in pesewas')
  }
  const account = await repo.ensureAccount(tx, input.riderId)
  const balance = Number(account.balance)
  const creditLimit = Number(account.credit_limit)
  const balanceAfter = balance + input.amount

  if (balanceAfter < -creditLimit) {
    throw new ApiError('CREDIT_LIMIT_EXCEEDED', 409, 'This entry would exceed the credit limit', {
      balance,
      creditLimit,
      balanceAfter,
    })
  }

  const inserted = await repo.insertLedgerEntry(tx, {
    riderId: input.riderId,
    type: input.type,
    amount: input.amount,
    balanceAfter,
    idempotencyKey: input.idempotencyKey,
    note: input.note,
    createdBy: input.createdBy,
  })
  if (!inserted) {
    const raced = await repo.findLedgerByIdempotencyKeyForUpdate(tx, input.idempotencyKey)
    if (!raced) throw new ApiError('CONFLICT', 409, 'Ledger entry could not be recorded')
    return repo.toLedgerEntry(raced)
  }

  await repo.updateAccount(tx, input.riderId, {
    balance: balanceAfter,
    negativeSince: balanceAfter >= 0 ? null : (asDate(account.negative_since) ?? new Date()),
    status:
      account.status === 'restricted' && balanceAfter >= 0
        ? ('active' as AccountStatus)
        : undefined,
  })

  return repo.toLedgerEntry(inserted)
}

export async function cashTopup(input: {
  riderId: string
  amount: number
  note: string
  createdBy: string
  key: string
}): Promise<LedgerEntry> {
  if (input.amount <= 0) throw ApiError.validation('Cash top-up amount must be positive')
  const entry = await sql.begin(async (tx) =>
    manualEntry(tx, {
      riderId: input.riderId,
      type: 'cash_topup',
      amount: input.amount,
      note: input.note,
      createdBy: input.createdBy,
      idempotencyKey: input.key,
    }),
  )
  await publishWallet(input.riderId, entry)
  return entry
}

export async function adjust(input: {
  riderId: string
  type: 'bonus' | 'penalty' | 'adjustment'
  amount: number
  note: string
  createdBy: string
  key: string
}): Promise<LedgerEntry> {
  const entry = await sql.begin(async (tx) =>
    manualEntry(tx, {
      riderId: input.riderId,
      type: input.type,
      amount: input.amount,
      note: input.note,
      createdBy: input.createdBy,
      idempotencyKey: input.key,
    }),
  )
  await publishWallet(input.riderId, entry)
  return entry
}

export async function setCreditLimit(input: {
  riderId: string
  creditLimit: number
  createdBy: string
  note?: string
}): Promise<WalletSnapshot> {
  if (!Number.isSafeInteger(input.creditLimit) || input.creditLimit < 0) {
    throw ApiError.validation('creditLimit must be a non-negative integer in pesewas')
  }
  await sql.begin(async (tx) => {
    await repo.ensureAccount(tx, input.riderId)
    await repo.updateAccount(tx, input.riderId, { creditLimit: input.creditLimit })
  })
  return getWallet(input.riderId)
}

export async function publishWallet(riderId: string, entry: LedgerEntry): Promise<void> {
  await publishUser(riderId, REALTIME_EVENTS.walletUpdated, {
    balanceAfter: entry.balanceAfter,
    entry,
  })
}

export async function reconcile(): Promise<{ riderId: string; balance: number; ledger: number }[]> {
  const drifts: { riderId: string; balance: number; ledger: number }[] = []
  const riderIds = await repo.listRiderIdsWithLedger()

  for (const riderId of riderIds) {
    const account = await repo.findAccount(riderId)
    if (!account) continue
    const balance = Number(account.balance)
    const ledger = await repo.ledgerBalance(riderId)
    if (balance !== ledger) drifts.push({ riderId, balance, ledger })
  }

  if (drifts.length > 0) logger.warn('wallet.reconcile_drift', { count: drifts.length, drifts })
  return drifts
}

export async function applyDunningStatus(): Promise<{ restricted: number; blocked: number }> {
  const wallet = await getWalletConfig()
  const restrictBefore = new Date(Date.now() - wallet.restrictAfterDays * DAY_MS)
  const blockBefore = new Date(Date.now() - wallet.blockAfterDays * DAY_MS)

  const blocked = await sql<{ rider_id: string }[]>`
    UPDATE rider_accounts
    SET status = 'blocked', credit_limit = 0, updated_at = now()
    WHERE balance < 0
      AND status <> 'blocked'
      AND negative_since IS NOT NULL
      AND negative_since <= ${blockBefore.toISOString()}
    RETURNING rider_id
  `

  const restricted = await sql<{ rider_id: string }[]>`
    UPDATE rider_accounts
    SET status = 'restricted', updated_at = now()
    WHERE balance < 0
      AND status = 'active'
      AND negative_since IS NOT NULL
      AND negative_since <= ${restrictBefore.toISOString()}
      AND negative_since > ${blockBefore.toISOString()}
    RETURNING rider_id
  `

  return { restricted: restricted.length, blocked: blocked.length }
}

export async function listNegativeWallets(): Promise<
  { riderId: string; balance: number; status: AccountStatus; negativeSince: string | null }[]
> {
  const rows = await repo.listNegativeAccounts()
  return rows.map((row) => ({
    riderId: row.rider_id,
    balance: Number(row.balance),
    status: row.status,
    negativeSince: row.negative_since ? new Date(row.negative_since).toISOString() : null,
  }))
}

export async function applyCreditReview(): Promise<{
  proposed: number
  increased: number
}> {
  const candidates = await repo.listCreditCandidates()
  let increased = 0

  for (const candidate of candidates) {
    const completed = Number(candidate.completed_count)
    const rating = Number(candidate.rating_avg)
    const openDisputes = Number(candidate.open_disputes)
    const current = Number(candidate.credit_limit)
    const balance = Number(candidate.balance)

    let target = 0
    if (completed >= 100 && rating >= 4.5 && openDisputes === 0) target = 2_000
    else if (completed >= 30 && rating >= 4.5 && openDisputes === 0) target = 1_000

    if (target > current && balance >= 0) {
      await sql`
        UPDATE rider_accounts
        SET credit_limit = ${target}, updated_at = now()
        WHERE rider_id = ${candidate.rider_id}
      `
      increased += 1
    }
  }

  return { proposed: candidates.length, increased }
}

export async function countReversalsSince(riderId: string, since: Date): Promise<number> {
  return repo.countReversalsSince(riderId, since)
}
