import type postgres from 'postgres'
import { sql } from '../../db/client'
import type { SavedPlace, SavedPlacePoint, UpdateSavedPlaceInput } from './saved-places.types'

type Tx = postgres.TransactionSql

interface SavedPlaceRow {
  id: string
  label: string
  address_text: string
  landmark: string | null
  lat: number | string
  lng: number | string
  last_used_at: Date | string
}

function toSavedPlace(row: SavedPlaceRow): SavedPlace {
  return {
    id: row.id,
    label: row.label,
    addressText: row.address_text,
    landmark: row.landmark,
    lat: Number(row.lat),
    lng: Number(row.lng),
    lastUsedAt: new Date(row.last_used_at).toISOString(),
  }
}

export async function lockUser(tx: Tx, userId: string): Promise<void> {
  await tx`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`
}

export async function countForUser(tx: Tx, userId: string): Promise<number> {
  const [row] = await tx<{ count: string }[]>`
    SELECT count(*)::text AS count FROM saved_places WHERE user_id = ${userId}
  `
  return Number(row?.count ?? 0)
}

export async function listForUser(userId: string): Promise<SavedPlace[]> {
  const rows = await sql<SavedPlaceRow[]>`
    SELECT
      id,
      label,
      address_text,
      landmark,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      last_used_at
    FROM saved_places
    WHERE user_id = ${userId}
    ORDER BY last_used_at DESC
  `
  return rows.map(toSavedPlace)
}

export async function createForUser(
  tx: Tx,
  userId: string,
  id: string,
  input: SavedPlacePoint,
): Promise<SavedPlace> {
  const [row] = await tx<SavedPlaceRow[]>`
    INSERT INTO saved_places (id, user_id, label, point, address_text, landmark)
    VALUES (
      ${id},
      ${userId},
      ${input.label},
      ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography,
      ${input.addressText},
      ${input.landmark ?? null}
    )
    RETURNING
      id,
      label,
      address_text,
      landmark,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      last_used_at
  `
  if (!row) throw new Error('Failed to create saved place')
  return toSavedPlace(row)
}

export async function findOwned(userId: string, id: string): Promise<SavedPlace | null> {
  const [row] = await sql<SavedPlaceRow[]>`
    SELECT
      id,
      label,
      address_text,
      landmark,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      last_used_at
    FROM saved_places
    WHERE user_id = ${userId} AND id = ${id}
    LIMIT 1
  `
  return row ? toSavedPlace(row) : null
}

export async function updateOwned(
  userId: string,
  id: string,
  input: UpdateSavedPlaceInput,
): Promise<SavedPlace | null> {
  const [row] = await sql<SavedPlaceRow[]>`
    UPDATE saved_places
    SET
      label = COALESCE(${input.label ?? null}, label),
      address_text = COALESCE(${input.addressText ?? null}, address_text),
      landmark = CASE WHEN ${input.landmark === undefined} THEN landmark ELSE ${input.landmark ?? null} END,
      point = CASE
        WHEN ${input.lat ?? null}::float8 IS NULL OR ${input.lng ?? null}::float8 IS NULL THEN point
        ELSE ST_SetSRID(ST_MakePoint(${input.lng ?? 0}, ${input.lat ?? 0}), 4326)::geography
      END
    WHERE user_id = ${userId} AND id = ${id}
    RETURNING
      id,
      label,
      address_text,
      landmark,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      last_used_at
  `
  return row ? toSavedPlace(row) : null
}

export async function deleteOwned(userId: string, id: string): Promise<boolean> {
  const rows = await sql`
    DELETE FROM saved_places WHERE user_id = ${userId} AND id = ${id} RETURNING id
  `
  return rows.length > 0
}

export async function touchOwned(userId: string, id: string): Promise<boolean> {
  const rows = await sql`
    UPDATE saved_places SET last_used_at = now()
    WHERE user_id = ${userId} AND id = ${id}
    RETURNING id
  `
  return rows.length > 0
}
