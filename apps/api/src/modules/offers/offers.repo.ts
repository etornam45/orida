import type { OfferBy, OfferStatus } from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../../db/client'
import type { Offer } from './offers.types'

type Tx = postgres.TransactionSql

export interface OfferBaseRow {
  id: string
  order_id: string
  rider_id: string
  parent_offer_id: string | null
  proposed_by: OfferBy
  round: number
  price: number | string
  eta_minutes: number | null
  status: OfferStatus
  expires_at: Date | string
  created_at: Date | string
}

interface OfferWithRiderRow extends OfferBaseRow {
  rider_full_name: string | null
  rider_phone: string | null
  rider_avatar_url: string | null
  rider_rating_avg: number | string
  rider_rating_count: number
  rider_completed_count: number | null
  vehicle_plate_no: string | null
  vehicle_make_model: string | null
  vehicle_color: string | null
  vehicle_has_box: boolean | null
}

export interface InsertOfferInput {
  id: string
  orderId: string
  riderId: string
  parentOfferId: string | null
  proposedBy: OfferBy
  round: number
  price: number
  etaMinutes: number | null
  expiresAt: Date
}

const OFFER_BASE_FIELDS = sql`
  id,
  order_id,
  rider_id,
  parent_offer_id,
  proposed_by,
  round,
  price,
  eta_minutes,
  status,
  expires_at,
  created_at
`

const OFFER_WITH_RIDER_FIELDS = sql`
  ofr.id,
  ofr.order_id,
  ofr.rider_id,
  ofr.parent_offer_id,
  ofr.proposed_by,
  ofr.round,
  ofr.price,
  ofr.eta_minutes,
  ofr.status,
  ofr.expires_at,
  ofr.created_at,
  u.full_name AS rider_full_name,
  u.phone_e164 AS rider_phone,
  u.avatar_url AS rider_avatar_url,
  u.rating_avg AS rider_rating_avg,
  u.rating_count AS rider_rating_count,
  rp.completed_count AS rider_completed_count,
  v.plate_no AS vehicle_plate_no,
  v.make_model AS vehicle_make_model,
  v.color AS vehicle_color,
  v.has_box AS vehicle_has_box
`

const OFFER_WITH_RIDER_FROM = sql`
  FROM offers ofr
  JOIN users u ON u.id = ofr.rider_id
  LEFT JOIN rider_profiles rp ON rp.user_id = ofr.rider_id
  LEFT JOIN LATERAL (
    SELECT plate_no, make_model, color, has_box
    FROM vehicles
    WHERE rider_id = ofr.rider_id
    LIMIT 1
  ) v ON true
`

function toIso(value: Date | string): string {
  return new Date(value).toISOString()
}

function toOffer(row: OfferWithRiderRow): Offer {
  return {
    id: row.id,
    orderId: row.order_id,
    riderId: row.rider_id,
    parentOfferId: row.parent_offer_id,
    proposedBy: row.proposed_by,
    round: row.round,
    price: Number(row.price),
    etaMinutes: row.eta_minutes,
    status: row.status,
    expiresAt: toIso(row.expires_at),
    createdAt: toIso(row.created_at),
    rider: {
      id: row.rider_id,
      fullName: row.rider_full_name,
      // Only shared once the customer has chosen this rider.
      phone: row.status === 'accepted' ? row.rider_phone : null,
      avatarUrl: row.rider_avatar_url,
      ratingAvg: Number(row.rider_rating_avg),
      ratingCount: Number(row.rider_rating_count),
      completedCount: Number(row.rider_completed_count ?? 0),
      vehicle:
        row.vehicle_plate_no === null
          ? null
          : {
              plateNo: row.vehicle_plate_no,
              makeModel: row.vehicle_make_model,
              color: row.vehicle_color,
              hasBox: row.vehicle_has_box ?? false,
            },
    },
  }
}

export async function findByIdWithRider(id: string): Promise<Offer | null> {
  const [row] = await sql<OfferWithRiderRow[]>`
    SELECT ${OFFER_WITH_RIDER_FIELDS}
    ${OFFER_WITH_RIDER_FROM}
    WHERE ofr.id = ${id}
    LIMIT 1
  `
  return row ? toOffer(row) : null
}

export async function findWithRiderForUpdate(
  tx: Tx,
  id: string,
): Promise<OfferWithRiderRow | null> {
  const [row] = await tx<OfferWithRiderRow[]>`
    SELECT ${OFFER_WITH_RIDER_FIELDS}
    ${OFFER_WITH_RIDER_FROM}
    WHERE ofr.id = ${id}
    FOR UPDATE OF ofr
  `
  return row ?? null
}

export async function findForUpdate(
  tx: Tx,
  orderId: string,
  offerId: string,
): Promise<OfferBaseRow | null> {
  const [row] = await tx<OfferBaseRow[]>`
    SELECT ${OFFER_BASE_FIELDS}
    FROM offers
    WHERE order_id = ${orderId} AND id = ${offerId}
    FOR UPDATE
  `
  return row ?? null
}

export async function listForOrder(orderId: string, riderId?: string): Promise<Offer[]> {
  const riderFilter = riderId ? sql`AND ofr.rider_id = ${riderId}` : sql``
  const rows = await sql<OfferWithRiderRow[]>`
    SELECT ${OFFER_WITH_RIDER_FIELDS}
    ${OFFER_WITH_RIDER_FROM}
    WHERE ofr.order_id = ${orderId}
    ${riderFilter}
    ORDER BY ofr.created_at DESC, ofr.id DESC
  `
  return rows.map(toOffer)
}

export async function hasPendingForRider(orderId: string, riderId: string): Promise<boolean> {
  const [row] = await sql<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM offers
      WHERE order_id = ${orderId} AND rider_id = ${riderId} AND status = 'pending'
    ) AS exists
  `
  return row?.exists ?? false
}

export async function insertOffer(tx: Tx, input: InsertOfferInput): Promise<string> {
  const rows = await tx<{ id: string }[]>`
    INSERT INTO offers (
      id,
      order_id,
      rider_id,
      parent_offer_id,
      proposed_by,
      round,
      price,
      eta_minutes,
      status,
      expires_at
    )
    VALUES (
      ${input.id},
      ${input.orderId},
      ${input.riderId},
      ${input.parentOfferId},
      ${input.proposedBy}::offer_by,
      ${input.round},
      ${input.price},
      ${input.etaMinutes},
      'pending'::offer_status,
      ${input.expiresAt.toISOString()}
    )
    RETURNING id
  `

  const id = rows[0]?.id
  if (!id) throw new Error('Failed to create offer')
  return id
}

export async function markStatus(tx: Tx, offerId: string, status: OfferStatus): Promise<void> {
  await tx`
    UPDATE offers
    SET status = ${status}::offer_status
    WHERE id = ${offerId}
  `
}

export async function closePendingForOrder(
  tx: Tx,
  orderId: string,
  status: 'rejected' | 'expired',
  exceptOfferId?: string,
): Promise<string[]> {
  const exceptFilter = exceptOfferId ? sql`AND id <> ${exceptOfferId}` : sql``
  const rows = await tx<{ id: string }[]>`
    UPDATE offers
    SET status = ${status}::offer_status
    WHERE order_id = ${orderId} AND status = 'pending'
    ${exceptFilter}
    RETURNING id
  `
  return rows.map((row) => row.id)
}
