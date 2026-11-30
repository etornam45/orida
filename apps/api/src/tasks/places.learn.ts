import { sql } from '../db/client'
import { newId } from '../lib/tokens'
import type { TaskDef } from '../queue/types'

interface CompletedOrder {
  pickup_text: string
  dropoff_text: string
  customer_id: string
  customer_lat: number | string
  customer_lng: number | string
  drop_lat: number | string
  drop_lng: number | string
}

const GRID = 0.00045

function normaliseLabel(text: string): string | null {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (cleaned.length < 3 || cleaned.length > 80) return null
  return cleaned
}

export const placesLearn: TaskDef = {
  async run() {
    const orders = await sql<CompletedOrder[]>`
      SELECT
        pickup_text,
        dropoff_text,
        customer_id,
        ST_Y(pickup_point::geometry) AS customer_lat,
        ST_X(pickup_point::geometry) AS customer_lng,
        ST_Y(dropoff_point::geometry) AS drop_lat,
        ST_X(dropoff_point::geometry) AS drop_lng
      FROM orders
      WHERE status = 'delivered'
        AND delivered_at >= now() - interval '30 days'
    `

    const groups = new Map<
      string,
      {
        label: string
        lat: number
        lng: number
        orders: number
        customers: Set<string>
      }
    >()

    for (const order of orders) {
      const label = normaliseLabel(order.dropoff_text)
      if (!label) continue
      const lat = Number(order.drop_lat)
      const lng = Number(order.drop_lng)
      const key = `${label}|${Math.round(lat / GRID)}|${Math.round(lng / GRID)}`
      const group = groups.get(key) ?? {
        label,
        lat: 0,
        lng: 0,
        orders: 0,
        customers: new Set<string>(),
      }
      group.lat += lat
      group.lng += lng
      group.orders += 1
      group.customers.add(order.customer_id)
      groups.set(key, group)
    }

    for (const group of groups.values()) {
      if (group.orders < 3 || group.customers.size < 2) continue
      const lat = group.lat / group.orders
      const lng = group.lng / group.orders

      const [existing] = await sql<{ id: string }[]>`
        SELECT id FROM places
        WHERE lower(name) = ${group.label}
          AND ST_DWithin(point, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, 50)
        LIMIT 1
      `
      if (existing) continue

      const [candidate] = await sql<{ id: string }[]>`
        SELECT id FROM place_candidates
        WHERE label = ${group.label}
          AND status = 'pending'
          AND ST_DWithin(point, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, 50)
        LIMIT 1
      `
      if (candidate) continue

      await sql`
        INSERT INTO place_candidates (id, label, point, order_count, customer_count)
        VALUES (
          ${newId()},
          ${group.label},
          ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          ${group.orders},
          ${group.customers.size}
        )
      `
    }
  },
}
