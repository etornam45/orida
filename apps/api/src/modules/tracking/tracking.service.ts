import { haversineMeters, REALTIME_EVENTS } from '@orida/shared'
import { sql } from '../../db/client'
import { publishOrder } from '../realtime/publish'

export interface LocationFrame {
  lat: number
  lng: number
  acc?: number
  spd?: number
  ts?: number
}

export interface AcceptedLocation {
  lat: number
  lng: number
  heading: number | null
  ts: number
}

const MAX_ACCURACY_M = 100
const PING_SAMPLE_MS = 15_000
/** Drop fixes that imply travel faster than a motorbike can realistically sustain. */
const MAX_SPEED_MPS = 120_000 / 3_600
/** Tiny gaps are duplicate samples, not jumps. */
const MIN_JUMP_GAP_MS = 1_000

function normalise(frames: LocationFrame | LocationFrame[]): LocationFrame[] {
  return Array.isArray(frames) ? frames : [frames]
}

function valid(frame: LocationFrame): boolean {
  return (
    typeof frame?.lat === 'number' &&
    typeof frame?.lng === 'number' &&
    Number.isFinite(frame.lat) &&
    Number.isFinite(frame.lng) &&
    frame.lat >= -90 &&
    frame.lat <= 90 &&
    frame.lng >= -180 &&
    frame.lng <= 180 &&
    (frame.acc === undefined || (Number.isFinite(frame.acc) && frame.acc < MAX_ACCURACY_M))
  )
}

async function activeOrder(riderId: string): Promise<string | null> {
  const [row] = await sql<{ id: string }[]>`
    SELECT id
    FROM orders
    WHERE rider_id = ${riderId}
      AND status IN ('confirmed', 'in_transit')
    ORDER BY confirmed_at DESC NULLS LAST
    LIMIT 1
  `
  return row?.id ?? null
}

async function lastPingAt(orderId: string): Promise<number> {
  const [row] = await sql<{ recorded_at: Date | string | null }[]>`
    SELECT recorded_at
    FROM location_pings
    WHERE order_id = ${orderId}
    ORDER BY recorded_at DESC
    LIMIT 1
  `
  if (!row?.recorded_at) return 0
  return new Date(row.recorded_at).getTime()
}

async function previousPoint(
  riderId: string,
  orderId: string | null,
): Promise<{ lat: number; lng: number; ts: number } | null> {
  if (orderId) {
    const [ping] = await sql<{ lat: number; lng: number; recorded_at: Date | string }[]>`
      SELECT
        ST_Y(point::geometry) AS lat,
        ST_X(point::geometry) AS lng,
        recorded_at
      FROM location_pings
      WHERE order_id = ${orderId}
      ORDER BY recorded_at DESC
      LIMIT 1
    `
    if (ping) {
      return {
        lat: Number(ping.lat),
        lng: Number(ping.lng),
        ts: new Date(ping.recorded_at).getTime(),
      }
    }
  }

  const [profile] = await sql<{ lat: number | null; lng: number | null }[]>`
    SELECT
      CASE WHEN last_location IS NULL THEN NULL ELSE ST_Y(last_location::geometry) END AS lat,
      CASE WHEN last_location IS NULL THEN NULL ELSE ST_X(last_location::geometry) END AS lng
    FROM rider_profiles
    WHERE user_id = ${riderId}
    LIMIT 1
  `
  if (profile?.lat == null || profile?.lng == null) return null
  return { lat: Number(profile.lat), lng: Number(profile.lng), ts: 0 }
}

function isImpossibleJump(
  previous: { lat: number; lng: number; ts: number } | null,
  next: { lat: number; lng: number; ts: number },
): boolean {
  if (!previous || previous.ts <= 0) return false
  const gapMs = next.ts - previous.ts
  if (gapMs < MIN_JUMP_GAP_MS) return false
  const speedMps = haversineMeters(previous, next) / (gapMs / 1000)
  return speedMps > MAX_SPEED_MPS
}

export async function recordLocations(
  riderId: string,
  input: LocationFrame | LocationFrame[],
): Promise<void> {
  const frames = normalise(input).filter(valid)
  const latest = frames.at(-1)
  if (!latest) return

  const orderId = await activeOrder(riderId)
  const ts = latest.ts ?? Date.now()
  const previous = await previousPoint(riderId, orderId)
  if (isImpossibleJump(previous, { lat: latest.lat, lng: latest.lng, ts })) return

  await sql`
    UPDATE rider_profiles
    SET last_location = ST_SetSRID(ST_MakePoint(${latest.lng}, ${latest.lat}), 4326)::geography
    WHERE user_id = ${riderId}
  `

  if (!orderId) return

  await publishOrder(orderId, REALTIME_EVENTS.riderLocation, {
    lat: latest.lat,
    lng: latest.lng,
    heading: 0,
    ts,
  })

  const last = await lastPingAt(orderId)
  if (Date.now() - last < PING_SAMPLE_MS) return

  await sql`
    INSERT INTO location_pings (order_id, rider_id, point, speed_mps, accuracy_m, recorded_at)
    VALUES (
      ${orderId},
      ${riderId},
      ST_SetSRID(ST_MakePoint(${latest.lng}, ${latest.lat}), 4326)::geography,
      ${latest.spd ?? null},
      ${latest.acc ?? null},
      ${new Date(ts).toISOString()}
    )
  `
}
