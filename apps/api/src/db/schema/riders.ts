import { boolean, date, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { geographyPoint } from './column-types'
import { docTypeEnum, riderStatusEnum } from './enums'
import { users } from './users'

export const riderProfiles = pgTable(
  'rider_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: riderStatusEnum('status').notNull().default('pending'),
    isOnline: boolean('is_online').notNull().default(false),
    lastLocation: geographyPoint('last_location'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    completedCount: integer('completed_count').notNull().default(0),
    cancelCount: integer('cancel_count').notNull().default(0),
    approvedBy: uuid('approved_by').references(() => users.id),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
  },
  (table) => [index('rider_profiles_status_online_idx').on(table.status, table.isOnline)],
)

export const vehicles = pgTable(
  'vehicles',
  {
    id: uuid('id').primaryKey(),
    riderId: uuid('rider_id')
      .notNull()
      .references(() => riderProfiles.userId, { onDelete: 'cascade' }),
    plateNo: text('plate_no').notNull(),
    makeModel: text('make_model'),
    color: text('color'),
    hasBox: boolean('has_box').notNull().default(false),
  },
  (table) => [index('vehicles_rider_idx').on(table.riderId)],
)

export const riderDocuments = pgTable(
  'rider_documents',
  {
    id: uuid('id').primaryKey(),
    riderId: uuid('rider_id')
      .notNull()
      .references(() => riderProfiles.userId, { onDelete: 'cascade' }),
    type: docTypeEnum('type').notNull(),
    storageKey: text('storage_key').notNull(),
    verified: boolean('verified').notNull().default(false),
    expiresOn: date('expires_on'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('rider_documents_rider_idx').on(table.riderId)],
)
