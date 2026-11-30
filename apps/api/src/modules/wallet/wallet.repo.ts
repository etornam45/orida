import type { AccountStatus, LedgerEntryType, PaymentStatus } from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../../db/client'
import type { CreateTopupInput, LedgerEntry, Topup } from './wallet.types'

type Tx = postgres.TransactionSql

export interface AccountRow {
  rider_id: string
  balance: number | string
  credit_limit: number | string
  status: AccountStatus
  negative_since: Date | string | null
  updated_at: Date | string
}

export interface LedgerRow {
  id: number
  rider_id: string
  type: LedgerEntryType
  amount: number | string
  balance_after: number | string
  order_id: string | null
  topup_id: string | null
  idempotency_key: string
  note: string | null
  created_at: Date | string
}

export interface TopupRow {
  id: string
  rider_id: string
  amount: number | string
  currency: string
  provider: string
  provider_ref: string
  provider_txn_id: string | null
  momo_network: string | null
  momo_number: string | null
  status: PaymentStatus
  failure_reason: string | null
  created_at: Date | string
  updated_at: Date | string
}

const LEDGER_FIELDS = sql`
  id,
  rider_id,
  type,
  amount,
  balance_after,
  order_id,
  topup_id,
  idempotency_key,
  note,
  created_at
`

const TOPUP_FIELDS = sql`
  id,
  rider_id,
  amount,
  currency,
  provider,
  provider_ref,
  provider_txn_id,
  momo_network,
  momo_number,
  status,
  failure_reason,
  created_at,
  updated_at
`

export function toLedgerEntry(row: LedgerRow): LedgerEntry {
  return {
    id: row.id,
    type: row.type,
    amount: Number(row.amount),
    balanceAfter: Number(row.balance_after),
    orderId: row.order_id,
    topupId: row.topup_id,
    note: row.note,
    createdAt: new Date(row.created_at).toISOString(),
  }
}

export function toTopup(row: TopupRow): Topup {
  return {
    id: row.id,
    riderId: row.rider_id,
    amount: Number(row.amount),
    currency: 'GHS',
    provider: row.provider,
    providerRef: row.provider_ref,
    providerTxnId: row.provider_txn_id,
    momoNetwork: (row.momo_network as Topup['momoNetwork']) ?? null,
    momoNumber: row.momo_number,
    status: row.status,
    failureReason: row.failure_reason,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  }
}

export async function ensureAccount(tx: Tx, riderId: string): Promise<AccountRow> {
  await tx`
    INSERT INTO rider_accounts (rider_id, balance, credit_limit, status)
    VALUES (${riderId}, 0, 0, 'active')
    ON CONFLICT (rider_id) DO NOTHING
  `
  return lockAccount(tx, riderId)
}

export async function lockAccount(tx: Tx, riderId: string): Promise<AccountRow> {
  const [row] = await tx<AccountRow[]>`
    SELECT rider_id, balance, credit_limit, status, negative_since, updated_at
    FROM rider_accounts
    WHERE rider_id = ${riderId}
    FOR UPDATE
  `
  if (!row) throw new Error(`rider_accounts row missing for ${riderId}`)
  return row
}

export async function findAccount(riderId: string): Promise<AccountRow | null> {
  const [row] = await sql<AccountRow[]>`
    SELECT rider_id, balance, credit_limit, status, negative_since, updated_at
    FROM rider_accounts
    WHERE rider_id = ${riderId}
    LIMIT 1
  `
  return row ?? null
}

export async function updateAccount(
  tx: Tx,
  riderId: string,
  input: {
    balance?: number
    creditLimit?: number
    status?: AccountStatus
    negativeSince?: Date | null
  },
): Promise<void> {
  const setBalance = input.balance === undefined ? sql`` : sql`balance = ${input.balance},`
  const setCredit =
    input.creditLimit === undefined ? sql`` : sql`credit_limit = ${input.creditLimit},`
  const setStatus = input.status === undefined ? sql`` : sql`status = ${input.status},`
  const setNegative =
    input.negativeSince === undefined
      ? sql``
      : sql`negative_since = ${input.negativeSince ? input.negativeSince.toISOString() : null},`

  await tx`
    UPDATE rider_accounts
    SET ${setBalance} ${setCredit} ${setStatus} ${setNegative}
        updated_at = now()
    WHERE rider_id = ${riderId}
  `
}

export async function findLedgerByIdempotencyKey(key: string): Promise<LedgerRow | null> {
  const [row] = await sql<LedgerRow[]>`
    SELECT ${LEDGER_FIELDS} FROM ledger_entries WHERE idempotency_key = ${key} LIMIT 1
  `
  return row ?? null
}

export async function findLedgerByIdempotencyKeyForUpdate(
  tx: Tx,
  key: string,
): Promise<LedgerRow | null> {
  const [row] = await tx<LedgerRow[]>`
    SELECT ${LEDGER_FIELDS} FROM ledger_entries WHERE idempotency_key = ${key} LIMIT 1
  `
  return row ?? null
}

export async function insertLedgerEntry(
  tx: Tx,
  input: {
    riderId: string
    type: LedgerEntryType
    amount: number
    balanceAfter: number
    orderId?: string | null
    topupId?: string | null
    idempotencyKey: string
    note?: string | null
    createdBy?: string | null
  },
): Promise<LedgerRow | null> {
  const [row] = await tx<LedgerRow[]>`
    INSERT INTO ledger_entries (
      rider_id,
      type,
      amount,
      balance_after,
      order_id,
      topup_id,
      idempotency_key,
      note,
      created_by
    )
    VALUES (
      ${input.riderId},
      ${input.type}::ledger_entry_type,
      ${input.amount},
      ${input.balanceAfter},
      ${input.orderId ?? null},
      ${input.topupId ?? null},
      ${input.idempotencyKey},
      ${input.note ?? null},
      ${input.createdBy ?? null}
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING ${LEDGER_FIELDS}
  `
  return row ?? null
}

export async function listLedger(
  riderId: string,
  input: { beforeId?: number; limit: number },
): Promise<LedgerEntry[]> {
  const before = input.beforeId ? sql`AND id < ${input.beforeId}` : sql``
  const rows = await sql<LedgerRow[]>`
    SELECT ${LEDGER_FIELDS}
    FROM ledger_entries
    WHERE rider_id = ${riderId}
    ${before}
    ORDER BY id DESC
    LIMIT ${input.limit}
  `
  return rows.map(toLedgerEntry)
}

export async function findFeeEntry(orderId: string): Promise<LedgerRow | null> {
  const [row] = await sql<LedgerRow[]>`
    SELECT ${LEDGER_FIELDS}
    FROM ledger_entries
    WHERE order_id = ${orderId} AND type = 'fee_accrual'
    LIMIT 1
  `
  return row ?? null
}

export async function findReversalEntry(orderId: string): Promise<LedgerRow | null> {
  const [row] = await sql<LedgerRow[]>`
    SELECT ${LEDGER_FIELDS}
    FROM ledger_entries
    WHERE order_id = ${orderId} AND type = 'fee_reversal'
    LIMIT 1
  `
  return row ?? null
}

export async function countReversalsSince(riderId: string, since: Date): Promise<number> {
  const [row] = await sql<{ count: number | string }[]>`
    SELECT count(*) AS count
    FROM ledger_entries
    WHERE rider_id = ${riderId}
      AND type = 'fee_reversal'
      AND created_at >= ${since.toISOString()}
  `
  return Number(row?.count ?? 0)
}

export async function insertTopup(tx: Tx, input: CreateTopupInput): Promise<TopupRow> {
  const [row] = await tx<TopupRow[]>`
    INSERT INTO rider_topups (
      id,
      rider_id,
      amount,
      currency,
      provider,
      provider_ref,
      momo_network,
      momo_number,
      status
    )
    VALUES (
      ${input.id},
      ${input.riderId},
      ${input.amount},
      'GHS',
      ${input.provider},
      ${input.providerRef},
      ${input.momoNetwork},
      ${input.momoNumber},
      'initiated'::payment_status
    )
    RETURNING ${TOPUP_FIELDS}
  `
  if (!row) throw new Error('Failed to create top-up')
  return row
}

export async function findTopupById(id: string): Promise<TopupRow | null> {
  const [row] = await sql<
    TopupRow[]
  >`SELECT ${TOPUP_FIELDS} FROM rider_topups WHERE id = ${id} LIMIT 1`
  return row ?? null
}

export async function findTopupByIdForUpdate(tx: Tx, id: string): Promise<TopupRow | null> {
  const [row] = await tx<TopupRow[]>`
    SELECT ${TOPUP_FIELDS} FROM rider_topups WHERE id = ${id} FOR UPDATE
  `
  return row ?? null
}

export async function findTopupByProviderRef(ref: string): Promise<TopupRow | null> {
  const [row] = await sql<TopupRow[]>`
    SELECT ${TOPUP_FIELDS} FROM rider_topups WHERE provider_ref = ${ref} LIMIT 1
  `
  return row ?? null
}

export async function listTopups(
  riderId: string,
  input: { before?: Date; limit: number },
): Promise<Topup[]> {
  const before = input.before ? sql`AND created_at < ${input.before.toISOString()}` : sql``
  const rows = await sql<TopupRow[]>`
    SELECT ${TOPUP_FIELDS}
    FROM rider_topups
    WHERE rider_id = ${riderId}
    ${before}
    ORDER BY created_at DESC, id DESC
    LIMIT ${input.limit}
  `
  return rows.map(toTopup)
}

export async function updateTopup(
  tx: Tx,
  input: {
    id: string
    status: PaymentStatus
    providerTxnId?: string | null
    failureReason?: string | null
  },
): Promise<TopupRow> {
  const [row] = await tx<TopupRow[]>`
    UPDATE rider_topups
    SET status = ${input.status}::payment_status,
        provider_txn_id = COALESCE(${input.providerTxnId ?? null}, provider_txn_id),
        failure_reason = ${input.failureReason ?? null},
        updated_at = now()
    WHERE id = ${input.id}
    RETURNING ${TOPUP_FIELDS}
  `
  if (!row) throw new Error('Failed to update top-up')
  return row
}

export async function listNegativeAccounts(): Promise<
  {
    rider_id: string
    balance: number | string
    status: AccountStatus
    negative_since: Date | string | null
  }[]
> {
  return sql`
    SELECT rider_id, balance, status, negative_since
    FROM rider_accounts
    WHERE balance < 0
  `
}

export async function listCreditCandidates(): Promise<
  {
    rider_id: string
    balance: number | string
    credit_limit: number | string
    completed_count: number
    cancel_count: number
    rating_avg: number | string
    rating_count: number
    open_disputes: number | string
  }[]
> {
  return sql`
    SELECT
      ra.rider_id,
      ra.balance,
      ra.credit_limit,
      rp.completed_count,
      rp.cancel_count,
      u.rating_avg,
      u.rating_count,
      (
        SELECT count(*)
        FROM disputes d
        JOIN orders o ON o.id = d.order_id
        WHERE o.rider_id = ra.rider_id AND d.status = 'open'
      ) AS open_disputes
    FROM rider_accounts ra
    JOIN rider_profiles rp ON rp.user_id = ra.rider_id
    JOIN users u ON u.id = ra.rider_id
    WHERE rp.status = 'approved'
    ORDER BY rp.completed_count DESC
    LIMIT 500
  `
}

export async function ledgerBalance(riderId: string): Promise<number> {
  const [row] = await sql<{ total: number | string | null }[]>`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM ledger_entries
    WHERE rider_id = ${riderId}
  `
  return Number(row?.total ?? 0)
}

export async function listRiderIdsWithLedger(): Promise<string[]> {
  const rows = await sql<{ rider_id: string }[]>`
    SELECT DISTINCT rider_id FROM ledger_entries
  `
  return rows.map((row) => row.rider_id)
}
