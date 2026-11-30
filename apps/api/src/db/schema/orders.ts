import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { geographyPoint } from './column-types'
import {
  offerByEnum,
  offerStatusEnum,
  orderChannelEnum,
  orderStatusEnum,
  packageSizeEnum,
  pickupAccuracyEnum,
} from './enums'
import { users } from './users'

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey(),
    shortCode: text('short_code').notNull().unique(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id),
    riderId: uuid('rider_id').references(() => users.id),
    status: orderStatusEnum('status').notNull().default('searching'),

    pickupPoint: geographyPoint('pickup_point').notNull(),
    pickupText: text('pickup_text').notNull(),
    pickupContact: text('pickup_contact').notNull(),

    dropoffPoint: geographyPoint('dropoff_point').notNull(),
    dropoffText: text('dropoff_text').notNull(),
    receiverName: text('receiver_name').notNull(),
    receiverPhone: text('receiver_phone').notNull(),

    packageSize: packageSizeEnum('package_size').notNull(),
    packageNote: text('package_note'),
    declaredValue: bigint('declared_value', { mode: 'number' }),

    distanceM: integer('distance_m').notNull(),
    minPrice: bigint('min_price', { mode: 'number' }).notNull(),
    maxPrice: bigint('max_price', { mode: 'number' }).notNull(),
    proposedPrice: bigint('proposed_price', { mode: 'number' }).notNull(),
    agreedPrice: bigint('agreed_price', { mode: 'number' }),
    platformFee: bigint('platform_fee', { mode: 'number' }),
    paymentMethodToRider: text('payment_method_to_rider'),
    channel: orderChannelEnum('channel').notNull().default('app'),
    pickupAccuracy: pickupAccuracyEnum('pickup_accuracy').notNull().default('exact'),
    autoAccept: boolean('auto_accept').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id),
    organizationId: uuid('organization_id'),
    externalRef: text('external_ref'),
    batchId: uuid('batch_id'),
    dispatchMode: text('dispatch_mode').notNull().default('broadcast'),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
    payer: text('payer').notNull().default('sender'),
    quoteId: uuid('quote_id'),

    deliveryOtpHash: text('delivery_otp_hash'),
    searchExpiresAt: timestamp('search_expires_at', { withTimezone: true }).notNull(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    pickedUpAt: timestamp('picked_up_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: uuid('cancelled_by').references(() => users.id),
    cancelReason: text('cancel_reason'),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('orders_customer_idx').on(table.customerId, table.createdAt),
    index('orders_rider_idx').on(table.riderId, table.createdAt),
    index('orders_status_idx').on(table.status),
    index('orders_searching_pickup_idx').on(table.pickupPoint).where(sql`status = 'searching'`),
    index('orders_active_customer_idx')
      .on(table.customerId)
      .where(sql`status IN ('searching', 'confirmed', 'in_transit')`),
    index('orders_active_rider_idx')
      .on(table.riderId)
      .where(sql`rider_id IS NOT NULL AND status IN ('confirmed', 'in_transit')`),
    index('orders_organization_idx')
      .on(table.organizationId, table.createdAt)
      .where(sql`organization_id IS NOT NULL`),
    check('orders_price_in_range', sql`proposed_price BETWEEN min_price AND max_price`),
  ],
)

export const orderEvents = pgTable(
  'order_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => users.id),
    type: text('type').notNull(),
    data: jsonb('data').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('order_events_order_idx').on(table.orderId, table.id)],
)

export const orderPhotos = pgTable(
  'order_photos',
  {
    id: uuid('id').primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    storageKey: text('storage_key').notNull(),
    takenBy: uuid('taken_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('order_photos_order_idx').on(table.orderId)],
)

export const offers = pgTable(
  'offers',
  {
    id: uuid('id').primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    riderId: uuid('rider_id')
      .notNull()
      .references(() => users.id),
    parentOfferId: uuid('parent_offer_id').references((): AnyPgColumn => offers.id),
    proposedBy: offerByEnum('proposed_by').notNull(),
    round: smallint('round').notNull().default(1),
    price: bigint('price', { mode: 'number' }).notNull(),
    etaMinutes: smallint('eta_minutes'),
    status: offerStatusEnum('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('offers_order_idx').on(table.orderId, table.status),
    uniqueIndex('one_open_offer_per_rider')
      .on(table.orderId, table.riderId)
      .where(sql`status = 'pending'`),
  ],
)

export const locationPings = pgTable(
  'location_pings',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    riderId: uuid('rider_id')
      .notNull()
      .references(() => users.id),
    point: geographyPoint('point').notNull(),
    speedMps: real('speed_mps'),
    accuracyM: real('accuracy_m'),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('location_pings_order_idx').on(table.orderId, table.recordedAt)],
)

export const ratings = pgTable(
  'ratings',
  {
    id: uuid('id').primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fromUser: uuid('from_user')
      .notNull()
      .references(() => users.id),
    toUser: uuid('to_user')
      .notNull()
      .references(() => users.id),
    stars: smallint('stars').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ratings_order_from_uq').on(table.orderId, table.fromUser),
    check('ratings_stars_range', sql`stars BETWEEN 1 AND 5`),
  ],
)
