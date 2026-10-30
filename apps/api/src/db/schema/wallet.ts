import { sql } from 'drizzle-orm'
import {
  bigint,
  bigserial,
  char,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { accountStatusEnum, ledgerEntryTypeEnum, paymentStatusEnum } from './enums'
import { orders } from './orders'
import { users } from './users'

export const riderAccounts = pgTable('rider_accounts', {
  riderId: uuid('rider_id')
    .primaryKey()
    .references(() => users.id),
  balance: bigint('balance', { mode: 'number' }).notNull().default(0),
  creditLimit: bigint('credit_limit', { mode: 'number' }).notNull().default(0),
  status: accountStatusEnum('status').notNull().default('active'),
  negativeSince: timestamp('negative_since', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const riderTopups = pgTable(
  'rider_topups',
  {
    id: uuid('id').primaryKey(),
    riderId: uuid('rider_id')
      .notNull()
      .references(() => users.id),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    currency: char('currency', { length: 3 }).notNull().default('GHS'),
    provider: text('provider').notNull(),
    providerRef: text('provider_ref').notNull().unique(),
    providerTxnId: text('provider_txn_id'),
    momoNetwork: text('momo_network'),
    momoNumber: text('momo_number'),
    status: paymentStatusEnum('status').notNull().default('initiated'),
    failureReason: text('failure_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('rider_topups_rider_idx').on(table.riderId, table.createdAt),
    index('rider_topups_pending_idx')
      .on(table.status)
      .where(sql`status IN ('initiated','pending_approval')`),
  ],
)

export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    riderId: uuid('rider_id')
      .notNull()
      .references(() => riderAccounts.riderId),
    type: ledgerEntryTypeEnum('type').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    balanceAfter: bigint('balance_after', { mode: 'number' }).notNull(),
    orderId: uuid('order_id').references(() => orders.id),
    topupId: uuid('topup_id').references(() => riderTopups.id),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    note: text('note'),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ledger_entries_rider_idx').on(table.riderId, table.id),
    uniqueIndex('one_fee_per_order').on(table.orderId).where(sql`type = 'fee_accrual'`),
    uniqueIndex('one_reversal_per_order').on(table.orderId).where(sql`type = 'fee_reversal'`),
  ],
)

export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuid('id').primaryKey(),
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    payload: jsonb('payload').notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('webhook_events_provider_event_uq').on(table.provider, table.eventId)],
)
