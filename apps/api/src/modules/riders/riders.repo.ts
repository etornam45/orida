import type { DocType, RiderStatus } from '@orida/shared'
import type postgres from 'postgres'
import { sql } from '../../db/client'

type Tx = postgres.TransactionSql

export interface RiderProfile {
  userId: string
  status: RiderStatus
  isOnline: boolean
  lastLat: number | null
  lastLng: number | null
  lastSeenAt: string | null
  completedCount: number
  cancelCount: number
  approvedAt: string | null
}

export interface RiderDocument {
  id: string
  type: DocType
  storageKey: string
  verified: boolean
  expiresOn: string | null
  createdAt: string
}

export interface Vehicle {
  id: string
  plateNo: string
  makeModel: string | null
  color: string | null
  hasBox: boolean
}

export async function findProfile(userId: string): Promise<RiderProfile | null> {
  const [row] = await sql<
    {
      user_id: string
      status: RiderStatus
      is_online: boolean
      last_lat: number | string | null
      last_lng: number | string | null
      last_seen_at: Date | string | null
      completed_count: number
      cancel_count: number
      approved_at: Date | string | null
    }[]
  >`
    SELECT
      user_id,
      status,
      is_online,
      CASE WHEN last_location IS NULL THEN NULL ELSE ST_Y(last_location::geometry) END AS last_lat,
      CASE WHEN last_location IS NULL THEN NULL ELSE ST_X(last_location::geometry) END AS last_lng,
      last_seen_at,
      completed_count,
      cancel_count,
      approved_at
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
    lastSeenAt: row.last_seen_at ? new Date(row.last_seen_at).toISOString() : null,
    completedCount: row.completed_count,
    cancelCount: row.cancel_count,
    approvedAt: row.approved_at ? new Date(row.approved_at).toISOString() : null,
  }
}

export async function upsertProfile(
  tx: Tx,
  input: { userId: string; status: RiderStatus },
): Promise<void> {
  await tx`
    INSERT INTO rider_profiles (user_id, status)
    VALUES (${input.userId}, ${input.status}::rider_status)
    ON CONFLICT (user_id) DO UPDATE SET status = EXCLUDED.status
  `
}

export async function updateFullName(tx: Tx, userId: string, fullName: string): Promise<void> {
  await tx`
    UPDATE users
    SET full_name = ${fullName}, updated_at = now()
    WHERE id = ${userId}
  `
}

export async function setRiderRole(tx: Tx, userId: string): Promise<void> {
  await tx`
    UPDATE users
    SET role = 'rider'::user_role, updated_at = now()
    WHERE id = ${userId} AND role <> 'rider'
  `
}

export async function upsertVehicle(
  tx: Tx,
  input: {
    riderId: string
    plateNo: string
    makeModel?: string | null
    color?: string | null
    hasBox?: boolean
  },
): Promise<Vehicle> {
  const [existing] = await tx<{ id: string }[]>`
    SELECT id FROM vehicles WHERE rider_id = ${input.riderId} ORDER BY id LIMIT 1
  `

  if (existing) {
    const [row] = await tx<
      {
        id: string
        plate_no: string
        make_model: string | null
        color: string | null
        has_box: boolean
      }[]
    >`
      UPDATE vehicles
      SET plate_no = ${input.plateNo},
          make_model = ${input.makeModel ?? null},
          color = ${input.color ?? null},
          has_box = ${input.hasBox ?? false}
      WHERE id = ${existing.id}
      RETURNING id, plate_no, make_model, color, has_box
    `
    if (!row) throw new Error('Failed to update vehicle')
    return toVehicle(row)
  }

  const [row] = await tx<
    {
      id: string
      plate_no: string
      make_model: string | null
      color: string | null
      has_box: boolean
    }[]
  >`
    INSERT INTO vehicles (id, rider_id, plate_no, make_model, color, has_box)
    VALUES (
      ${Bun.randomUUIDv7()},
      ${input.riderId},
      ${input.plateNo},
      ${input.makeModel ?? null},
      ${input.color ?? null},
      ${input.hasBox ?? false}
    )
    RETURNING id, plate_no, make_model, color, has_box
  `
  if (!row) throw new Error('Failed to create vehicle')
  return toVehicle(row)
}

function toVehicle(row: {
  id: string
  plate_no: string
  make_model: string | null
  color: string | null
  has_box: boolean
}): Vehicle {
  return {
    id: row.id,
    plateNo: row.plate_no,
    makeModel: row.make_model,
    color: row.color,
    hasBox: row.has_box,
  }
}

export async function findVehicle(riderId: string): Promise<Vehicle | null> {
  const [row] = await sql<
    {
      id: string
      plate_no: string
      make_model: string | null
      color: string | null
      has_box: boolean
    }[]
  >`
    SELECT id, plate_no, make_model, color, has_box
    FROM vehicles
    WHERE rider_id = ${riderId}
    ORDER BY id
    LIMIT 1
  `
  return row ? toVehicle(row) : null
}

export async function setPresence(input: {
  userId: string
  online: boolean
  lat?: number
  lng?: number
}): Promise<void> {
  if (!input.online) {
    await sql`
      UPDATE rider_profiles
      SET is_online = false, last_seen_at = now()
      WHERE user_id = ${input.userId}
    `
    return
  }

  if (input.lat !== undefined && input.lng !== undefined) {
    await sql`
      UPDATE rider_profiles
      SET is_online = true,
          last_location = ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography,
          last_seen_at = now()
      WHERE user_id = ${input.userId}
    `
    return
  }

  await sql`
    UPDATE rider_profiles
    SET is_online = true, last_seen_at = now()
    WHERE user_id = ${input.userId}
  `
}

export async function insertDocument(input: {
  riderId: string
  type: DocType
  storageKey: string
  expiresOn?: string | null
}): Promise<RiderDocument> {
  const [row] = await sql<
    {
      id: string
      type: DocType
      storage_key: string
      verified: boolean
      expires_on: string | null
      created_at: Date | string
    }[]
  >`
    INSERT INTO rider_documents (id, rider_id, type, storage_key, expires_on)
    VALUES (
      ${Bun.randomUUIDv7()},
      ${input.riderId},
      ${input.type}::doc_type,
      ${input.storageKey},
      ${input.expiresOn ?? null}
    )
    RETURNING id, type, storage_key, verified, expires_on, created_at
  `
  if (!row) throw new Error('Failed to create document')
  return {
    id: row.id,
    type: row.type,
    storageKey: row.storage_key,
    verified: row.verified,
    expiresOn: row.expires_on,
    createdAt: new Date(row.created_at).toISOString(),
  }
}

export async function listDocuments(riderId: string): Promise<RiderDocument[]> {
  const rows = await sql<
    {
      id: string
      type: DocType
      storage_key: string
      verified: boolean
      expires_on: string | null
      created_at: Date | string
    }[]
  >`
    SELECT id, type, storage_key, verified, expires_on, created_at
    FROM rider_documents
    WHERE rider_id = ${riderId}
    ORDER BY created_at DESC
  `
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    storageKey: row.storage_key,
    verified: row.verified,
    expiresOn: row.expires_on,
    createdAt: new Date(row.created_at).toISOString(),
  }))
}

export async function earnings(riderId: string): Promise<{
  completedCount: number
  cashCollected: number
  platformFees: number
  todayCount: number
  weekCount: number
}> {
  const [row] = await sql<
    {
      completed_count: number | string
      cash_collected: number | string | null
      platform_fees: number | string | null
      today_count: number | string
      week_count: number | string
    }[]
  >`
    SELECT
      count(*) AS completed_count,
      COALESCE(SUM(agreed_price), 0) AS cash_collected,
      COALESCE(SUM(platform_fee), 0) AS platform_fees,
      count(*) FILTER (WHERE completed_at >= date_trunc('day', now())) AS today_count,
      count(*) FILTER (WHERE completed_at >= now() - interval '7 days') AS week_count
    FROM orders
    WHERE rider_id = ${riderId}
      AND status = 'completed'
  `
  return {
    completedCount: Number(row?.completed_count ?? 0),
    cashCollected: Number(row?.cash_collected ?? 0),
    platformFees: Number(row?.platform_fees ?? 0),
    todayCount: Number(row?.today_count ?? 0),
    weekCount: Number(row?.week_count ?? 0),
  }
}
