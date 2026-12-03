import type { OrderChannel, OrderStatus, PackageSize, PickupAccuracy } from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../../db/client'
import type {
  AvailableOrder,
  OrderDetail,
  OrderPoint,
  OrderSummary,
  RiderProfileRow,
} from './orders.types'

type Tx = postgres.TransactionSql

export interface OrderRow {
  id: string
  short_code: string
  customer_id: string
  rider_id: string | null
  status: OrderStatus
  pickup_lat: number | string
  pickup_lng: number | string
  pickup_text: string
  pickup_contact: string
  dropoff_lat: number | string
  dropoff_lng: number | string
  dropoff_text: string
  receiver_name: string
  receiver_phone: string
  package_size: PackageSize
  package_note: string | null
  distance_m: number
  min_price: number | string
  max_price: number | string
  proposed_price: number | string
  agreed_price: number | string | null
  platform_fee: number | string | null
  pickup_accuracy: PickupAccuracy
  channel: OrderChannel
  auto_accept: boolean
  delivery_otp_hash: string | null
  search_expires_at: Date | string
  confirmed_at: Date | string | null
  picked_up_at: Date | string | null
  delivered_at: Date | string | null
  cancelled_at: Date | string | null
  cancel_reason: string | null
  created_at: Date | string
  updated_at: Date | string
}

export interface InsertOrderInput {
  id: string
  shortCode: string
  customerId: string
  pickup: { lat: number; lng: number; text: string }
  pickupContact: string
  dropoff: { lat: number; lng: number; text: string }
  receiverName: string
  receiverPhone: string
  packageSize: PackageSize
  packageNote: string | null
  pickupAccuracy: PickupAccuracy
  distanceM: number
  minPrice: number
  maxPrice: number
  proposedPrice: number
  deliveryOtpHash: string
  searchExpiresAt: Date
  channel: OrderChannel
  autoAccept: boolean
}

export interface AvailableOrderRow {
  id: string
  pickup_lat: number | string
  pickup_lng: number | string
  pickup_text: string
  dropoff_lat: number | string
  dropoff_lng: number | string
  dropoff_text: string
  distance_m: number
  pickup_distance_m: number | string
  package_size: PackageSize
  min_price: number | string
  max_price: number | string
  proposed_price: number | string
  search_expires_at: Date | string
  created_at: Date | string
  has_pending_offer: boolean
  pending_offer_id: string | null
  counter_offer_id: string | null
  counter_price: number | string | null
  counter_expires_at: Date | string | null
}

const ORDER_FIELDS = sql`
  id,
  short_code,
  customer_id,
  rider_id,
  status,
  ST_Y(pickup_point::geometry) AS pickup_lat,
  ST_X(pickup_point::geometry) AS pickup_lng,
  pickup_text,
  pickup_contact,
  ST_Y(dropoff_point::geometry) AS dropoff_lat,
  ST_X(dropoff_point::geometry) AS dropoff_lng,
  dropoff_text,
  receiver_name,
  receiver_phone,
  package_size,
  package_note,
  distance_m,
  min_price,
  max_price,
  proposed_price,
  agreed_price,
  platform_fee,
  pickup_accuracy,
  channel,
  auto_accept,
  delivery_otp_hash,
  search_expires_at,
  confirmed_at,
  picked_up_at,
  delivered_at,
  cancelled_at,
  cancel_reason,
  created_at,
  updated_at
`

function toIso(value: Date | string): string {
  return new Date(value).toISOString()
}

function toNullableIso(value: Date | string | null): string | null {
  return value === null ? null : toIso(value)
}

function toPoint(lat: number | string, lng: number | string, text: string): OrderPoint {
  return { lat: Number(lat), lng: Number(lng), text }
}

export function toOrderSummary(row: OrderRow): OrderSummary {
  return {
    id: row.id,
    shortCode: row.short_code,
    status: row.status,
    pickupText: row.pickup_text,
    dropoffText: row.dropoff_text,
    distanceM: Number(row.distance_m),
    packageSize: row.package_size,
    price: {
      min: Number(row.min_price),
      max: Number(row.max_price),
      proposed: Number(row.proposed_price),
      agreed: row.agreed_price === null ? null : Number(row.agreed_price),
      currency: 'GHS',
    },
    riderId: row.rider_id,
    searchExpiresAt: toIso(row.search_expires_at),
    createdAt: toIso(row.created_at),
  }
}

export function toOrderDetail(row: OrderRow): OrderDetail {
  return {
    ...toOrderSummary(row),
    customerId: row.customer_id,
    pickup: toPoint(row.pickup_lat, row.pickup_lng, row.pickup_text),
    dropoff: toPoint(row.dropoff_lat, row.dropoff_lng, row.dropoff_text),
    pickupContact: row.pickup_contact,
    receiverName: row.receiver_name,
    receiverPhone: row.receiver_phone,
    packageNote: row.package_note,
    pickupAccuracy: row.pickup_accuracy,
    channel: row.channel,
    autoAccept: row.auto_accept,
    platformFee: row.platform_fee === null ? null : Number(row.platform_fee),
    confirmedAt: toNullableIso(row.confirmed_at),
    pickedUpAt: toNullableIso(row.picked_up_at),
    deliveredAt: toNullableIso(row.delivered_at),
    cancelledAt: toNullableIso(row.cancelled_at),
    cancelReason: row.cancel_reason,
    updatedAt: toIso(row.updated_at),
  }
}

export function toAvailableOrder(row: AvailableOrderRow): AvailableOrder {
  return {
    id: row.id,
    pickup: toPoint(row.pickup_lat, row.pickup_lng, row.pickup_text),
    dropoff: toPoint(row.dropoff_lat, row.dropoff_lng, row.dropoff_text),
    distanceM: Number(row.distance_m),
    pickupDistanceM: Math.round(Number(row.pickup_distance_m)),
    packageSize: row.package_size,
    price: {
      min: Number(row.min_price),
      max: Number(row.max_price),
      proposed: Number(row.proposed_price),
      currency: 'GHS',
    },
    searchExpiresAt: toIso(row.search_expires_at),
    createdAt: toIso(row.created_at),
    hasPendingOffer: row.has_pending_offer,
    pendingOfferId: row.pending_offer_id,
    counter:
      row.counter_offer_id && row.counter_price !== null && row.counter_expires_at !== null
        ? {
            offerId: row.counter_offer_id,
            price: Number(row.counter_price),
            expiresAt: toIso(row.counter_expires_at),
          }
        : null,
  }
}

export async function findById(id: string): Promise<OrderRow | null> {
  const [row] = await sql<OrderRow[]>`
    SELECT ${ORDER_FIELDS}
    FROM orders
    WHERE id = ${id}
    LIMIT 1
  `
  return row ?? null
}

export async function findByIdForUpdate(tx: Tx, id: string): Promise<OrderRow | null> {
  const [row] = await tx<OrderRow[]>`
    SELECT ${ORDER_FIELDS}
    FROM orders
    WHERE id = ${id}
    FOR UPDATE
  `
  return row ?? null
}

export async function insertOrder(tx: Tx, input: InsertOrderInput): Promise<OrderRow> {
  const rows = await tx<{ id: string }[]>`
    INSERT INTO orders (
      id,
      short_code,
      customer_id,
      status,
      pickup_point,
      pickup_text,
      pickup_contact,
      dropoff_point,
      dropoff_text,
      receiver_name,
      receiver_phone,
      package_size,
      package_note,
      distance_m,
      min_price,
      max_price,
      proposed_price,
      channel,
      auto_accept,
      pickup_accuracy,
      created_by,
      delivery_otp_hash,
      search_expires_at
    )
    VALUES (
      ${input.id},
      ${input.shortCode},
      ${input.customerId},
      'searching'::order_status,
      ST_SetSRID(ST_MakePoint(${input.pickup.lng}, ${input.pickup.lat}), 4326)::geography,
      ${input.pickup.text},
      ${input.pickupContact},
      ST_SetSRID(ST_MakePoint(${input.dropoff.lng}, ${input.dropoff.lat}), 4326)::geography,
      ${input.dropoff.text},
      ${input.receiverName},
      ${input.receiverPhone},
      ${input.packageSize}::package_size,
      ${input.packageNote},
      ${input.distanceM},
      ${input.minPrice},
      ${input.maxPrice},
      ${input.proposedPrice},
      ${input.channel}::order_channel,
      ${input.autoAccept},
      ${input.pickupAccuracy}::pickup_accuracy,
      ${input.customerId},
      ${input.deliveryOtpHash},
      ${input.searchExpiresAt.toISOString()}
    )
    RETURNING id
  `

  const id = rows[0]?.id
  if (!id) throw new Error('Failed to create order')
  const order = await findByIdForUpdate(tx, id)
  if (!order) throw new Error('Failed to load created order')
  return order
}

export async function insertEvent(
  tx: Tx,
  input: { orderId: string; actorId?: string | null; type: string; data?: unknown },
): Promise<void> {
  await tx`
    INSERT INTO order_events (order_id, actor_id, type, data)
    VALUES (
      ${input.orderId},
      ${input.actorId ?? null},
      ${input.type},
      ${JSON.stringify(input.data ?? {})}::jsonb
    )
  `
}

export async function listForCustomer(
  customerId: string,
  filter: { status?: OrderStatus; before?: Date; limit: number },
): Promise<OrderRow[]> {
  const statusFilter = filter.status ? sql`AND status = ${filter.status}::order_status` : sql``
  const beforeFilter = filter.before ? sql`AND created_at < ${filter.before.toISOString()}` : sql``

  return sql<OrderRow[]>`
    SELECT ${ORDER_FIELDS}
    FROM orders
    WHERE customer_id = ${customerId}
    ${statusFilter}
    ${beforeFilter}
    ORDER BY created_at DESC, id DESC
    LIMIT ${filter.limit}
  `
}

export async function listForRider(
  riderId: string,
  filter: { status?: OrderStatus; before?: Date; limit: number },
): Promise<OrderRow[]> {
  const statusFilter = filter.status ? sql`AND status = ${filter.status}::order_status` : sql``
  const beforeFilter = filter.before ? sql`AND created_at < ${filter.before.toISOString()}` : sql``

  return sql<OrderRow[]>`
    SELECT ${ORDER_FIELDS}
    FROM orders
    WHERE rider_id = ${riderId}
    ${statusFilter}
    ${beforeFilter}
    ORDER BY created_at DESC, id DESC
    LIMIT ${filter.limit}
  `
}

export async function listAvailableForRider(input: {
  riderId: string
  lat: number
  lng: number
  radiusM: number
  limit: number
}): Promise<AvailableOrderRow[]> {
  return sql<AvailableOrderRow[]>`
    SELECT
      o.id,
      ST_Y(o.pickup_point::geometry) AS pickup_lat,
      ST_X(o.pickup_point::geometry) AS pickup_lng,
      o.pickup_text,
      ST_Y(o.dropoff_point::geometry) AS dropoff_lat,
      ST_X(o.dropoff_point::geometry) AS dropoff_lng,
      o.dropoff_text,
      o.distance_m,
      ST_Distance(
        o.pickup_point,
        ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography
      ) AS pickup_distance_m,
      o.package_size,
      o.min_price,
      o.max_price,
      o.proposed_price,
      o.search_expires_at,
      o.created_at,
      COALESCE(po.proposed_by = 'rider', false) AS has_pending_offer,
      CASE WHEN po.proposed_by = 'rider' THEN po.id END AS pending_offer_id,
      CASE WHEN po.proposed_by = 'customer' THEN po.id END AS counter_offer_id,
      CASE WHEN po.proposed_by = 'customer' THEN po.price END AS counter_price,
      CASE WHEN po.proposed_by = 'customer' THEN po.expires_at END AS counter_expires_at
    FROM orders o
    LEFT JOIN LATERAL (
      SELECT p.id, p.proposed_by, p.price, p.expires_at
      FROM offers p
      WHERE p.order_id = o.id
        AND p.rider_id = ${input.riderId}
        AND p.status = 'pending'
        AND p.expires_at > now()
      LIMIT 1
    ) po ON true
    WHERE o.status = 'searching'
      AND o.search_expires_at > now()
      AND o.customer_id <> ${input.riderId}
      AND ST_DWithin(
        o.pickup_point,
        ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography,
        ${input.radiusM}
      )
    ORDER BY pickup_distance_m ASC, o.created_at ASC
    LIMIT ${input.limit}
  `
}

export async function findUserPhone(userId: string): Promise<string | null> {
  const [row] = await sql<{ phone_e164: string }[]>`
    SELECT phone_e164 FROM users WHERE id = ${userId} LIMIT 1
  `
  return row?.phone_e164 ?? null
}

export async function findRiderProfile(userId: string): Promise<RiderProfileRow | null> {
  const [row] = await sql<
    {
      user_id: string
      status: RiderProfileRow['status']
      is_online: boolean
      last_lat: number | string | null
      last_lng: number | string | null
    }[]
  >`
    SELECT
      user_id,
      status,
      is_online,
      CASE WHEN last_location IS NULL THEN NULL ELSE ST_Y(last_location::geometry) END AS last_lat,
      CASE WHEN last_location IS NULL THEN NULL ELSE ST_X(last_location::geometry) END AS last_lng
    FROM rider_profiles
    WHERE user_id = ${userId}
    LIMIT 1
  `
  if (!row) return null
  return {
    userId: row.user_id,
    status: row.status,
    isOnline: row.is_online,
    lastLat: row.last_lat === null ? null : Number(row.last_lat),
    lastLng: row.last_lng === null ? null : Number(row.last_lng),
  }
}

export async function markConfirmed(
  tx: Tx,
  input: { orderId: string; riderId: string; agreedPrice: number; platformFee: number },
): Promise<void> {
  await tx`
    UPDATE orders
    SET
      status = 'confirmed'::order_status,
      rider_id = ${input.riderId},
      agreed_price = ${input.agreedPrice},
      platform_fee = ${input.platformFee},
      confirmed_at = now(),
      updated_at = now()
    WHERE id = ${input.orderId}
  `
}

export async function markCancelled(
  tx: Tx,
  input: { orderId: string; cancelledBy: string; reason: string | null },
): Promise<void> {
  await tx`
    UPDATE orders
    SET
      status = 'cancelled'::order_status,
      cancelled_at = now(),
      cancelled_by = ${input.cancelledBy},
      cancel_reason = ${input.reason},
      updated_at = now()
    WHERE id = ${input.orderId}
  `
}

export async function markPickedUp(tx: Tx, orderId: string): Promise<void> {
  await tx`
    UPDATE orders
    SET status = 'in_transit'::order_status, picked_up_at = now(), updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function markDelivered(tx: Tx, orderId: string): Promise<void> {
  await tx`
    UPDATE orders
    SET
      status = 'delivered'::order_status,
      delivered_at = now(),
      delivery_otp_hash = NULL,
      updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function markCompleted(tx: Tx, orderId: string): Promise<void> {
  await tx`
    UPDATE orders
    SET status = 'completed'::order_status, updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function markExpired(tx: Tx, orderId: string): Promise<void> {
  await tx`
    UPDATE orders
    SET status = 'expired'::order_status, updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function setDeliveryOtpHash(
  tx: Tx,
  orderId: string,
  deliveryOtpHash: string,
): Promise<void> {
  await tx`
    UPDATE orders
    SET delivery_otp_hash = ${deliveryOtpHash}, updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function incrementRiderCompleted(tx: Tx, riderId: string): Promise<void> {
  await tx`
    UPDATE rider_profiles
    SET completed_count = completed_count + 1
    WHERE user_id = ${riderId}
  `
}

export async function countActiveForCustomer(tx: Tx, customerId: string): Promise<number> {
  const [row] = await tx<{ count: number | string }[]>`
    SELECT count(*) AS count
    FROM orders
    WHERE customer_id = ${customerId}
      AND status IN ('searching', 'confirmed', 'in_transit')
  `
  return Number(row?.count ?? 0)
}

export async function countOpenForCustomer(customerId: string): Promise<number> {
  const [row] = await sql<{ count: number | string }[]>`
    SELECT count(*) AS count
    FROM orders
    WHERE customer_id = ${customerId}
      AND status IN ('searching', 'confirmed', 'in_transit')
  `
  return Number(row?.count ?? 0)
}

export async function findBlockedUntil(userId: string): Promise<Date | null> {
  const [row] = await sql<{ blocked_until: Date | string | null }[]>`
    SELECT blocked_until FROM users WHERE id = ${userId} LIMIT 1
  `
  return row?.blocked_until ? new Date(row.blocked_until) : null
}

export async function isUserBlocked(userId: string): Promise<boolean> {
  const [row] = await sql<{ is_blocked: boolean }[]>`
    SELECT is_blocked FROM users WHERE id = ${userId} LIMIT 1
  `
  return row?.is_blocked ?? false
}

export async function updateProposedPrice(tx: Tx, orderId: string, price: number): Promise<void> {
  await tx`
    UPDATE orders
    SET proposed_price = ${price}, updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function markPickupPin(
  tx: Tx,
  orderId: string,
  lat: number,
  lng: number,
): Promise<void> {
  await tx`
    UPDATE orders
    SET pickup_point = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        pickup_accuracy = 'exact'::pickup_accuracy,
        updated_at = now()
    WHERE id = ${orderId}
  `
}

export async function incrementRiderCancelled(tx: Tx, riderId: string): Promise<void> {
  await tx`
    UPDATE rider_profiles
    SET cancel_count = cancel_count + 1
    WHERE user_id = ${riderId}
  `
}

export async function insertPhoto(
  tx: Tx,
  input: { orderId: string; kind: 'pickup' | 'dropoff'; storageKey: string; takenBy: string },
): Promise<void> {
  await tx`
    INSERT INTO order_photos (id, order_id, kind, storage_key, taken_by)
    VALUES (
      ${Bun.randomUUIDv7()},
      ${input.orderId},
      ${input.kind},
      ${input.storageKey},
      ${input.takenBy}
    )
  `
}

export async function countCustomerStrikesSince(userId: string, since: Date): Promise<number> {
  const [row] = await sql<{ count: number | string }[]>`
    SELECT count(*) AS count
    FROM order_events e
    JOIN orders o ON o.id = e.order_id
    WHERE o.customer_id = ${userId}
      AND e.type = 'order.cancelled'
      AND (e.data->>'strike')::boolean IS TRUE
      AND e.created_at >= ${since.toISOString()}
  `
  return Number(row?.count ?? 0)
}

export async function blockUserUntil(tx: Tx, userId: string, until: Date): Promise<void> {
  await tx`
    UPDATE users
    SET blocked_until = ${until.toISOString()}, updated_at = now()
    WHERE id = ${userId}
  `
}

export async function insertRating(
  tx: Tx,
  input: {
    id: string
    orderId: string
    fromUser: string
    toUser: string
    stars: number
    comment: string | null
  },
): Promise<void> {
  await tx`
    INSERT INTO ratings (id, order_id, from_user, to_user, stars, comment)
    VALUES (
      ${input.id},
      ${input.orderId},
      ${input.fromUser},
      ${input.toUser},
      ${input.stars},
      ${input.comment}
    )
  `
}

export async function findRating(
  orderId: string,
  fromUser: string,
): Promise<{ id: string } | null> {
  const [row] = await sql<{ id: string }[]>`
    SELECT id FROM ratings WHERE order_id = ${orderId} AND from_user = ${fromUser} LIMIT 1
  `
  return row ?? null
}

export async function updateUserRating(tx: Tx, toUser: string, stars: number): Promise<void> {
  await tx`
    UPDATE users
    SET rating_avg = ((rating_avg * rating_count) + ${stars}) / (rating_count + 1),
        rating_count = rating_count + 1,
        updated_at = now()
    WHERE id = ${toUser}
  `
}

export async function insertDispute(
  tx: Tx,
  input: { id: string; orderId: string; openedBy: string; reason: string },
): Promise<void> {
  await tx`
    INSERT INTO disputes (id, order_id, opened_by, reason, status)
    VALUES (${input.id}, ${input.orderId}, ${input.openedBy}, ${input.reason}, 'open')
  `
}

export async function findOpenDispute(orderId: string): Promise<{ id: string } | null> {
  const [row] = await sql<{ id: string }[]>`
    SELECT id FROM disputes WHERE order_id = ${orderId} AND status = 'open' LIMIT 1
  `
  return row ?? null
}

export async function markDisputed(tx: Tx, orderId: string): Promise<void> {
  await tx`
    UPDATE orders SET status = 'disputed'::order_status, updated_at = now() WHERE id = ${orderId}
  `
}

export async function countLocationPingsSince(orderId: string, since: Date): Promise<number> {
  const [row] = await sql<{ count: number | string }[]>`
    SELECT count(*) AS count
    FROM location_pings
    WHERE order_id = ${orderId} AND recorded_at > ${since.toISOString()}
  `
  return Number(row?.count ?? 0)
}

export async function countActiveForRider(tx: Tx, riderId: string): Promise<number> {
  const [row] = await tx<{ count: number | string }[]>`
    SELECT count(*) AS count
    FROM orders
    WHERE rider_id = ${riderId}
      AND status IN ('confirmed', 'in_transit')
  `
  return Number(row?.count ?? 0)
}
