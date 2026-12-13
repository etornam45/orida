import { sql } from '../../db/client'
import type { NearbyPlacesInput, PlaceSummary, SearchPlacesInput } from './places.types'

interface PlaceRow {
  id: string
  name: string
  alt_names: string[]
  category: string | null
  area: string | null
  lat: number | string
  lng: number | string
  distance_m: number | string | null
}

function toPlace(row: PlaceRow): PlaceSummary {
  return {
    id: row.id,
    name: row.name,
    altNames: row.alt_names,
    category: row.category,
    area: row.area,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distanceM: row.distance_m === null ? null : Math.round(Number(row.distance_m)),
    source: 'catalog',
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

export async function searchPlaces(input: SearchPlacesInput): Promise<PlaceSummary[]> {
  const pattern = `%${escapeLike(input.q)}%`
  const { lat, lng } = input
  const hasPoint = lat !== undefined && lng !== undefined
  const point =
    lat !== undefined && lng !== undefined
      ? sql`ST_MakePoint(${lng}, ${lat})::geography`
      : sql`NULL::geography`

  const rows = await sql<PlaceRow[]>`
    SELECT
      id,
      name,
      alt_names,
      category,
      area,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      ST_Distance(point, ${point}) AS distance_m,
      GREATEST(similarity(name, ${input.q}), word_similarity(${input.q}, name)) AS score
    FROM places
    WHERE
      name ILIKE ${pattern} ESCAPE '\\'
      OR EXISTS (
        SELECT 1 FROM unnest(alt_names) AS alt
        WHERE alt ILIKE ${pattern} ESCAPE '\\'
      )
      OR name % ${input.q}
      OR ${input.q} <% name
    ORDER BY
      CASE
        WHEN lower(name) = lower(${input.q}) THEN 0
        WHEN lower(name) LIKE lower(${input.q}) || '%' THEN 1
        WHEN name ILIKE ${pattern} ESCAPE '\\' THEN 2
        ELSE 3
      END,
      score DESC,
      ${hasPoint ? sql`distance_m ASC NULLS LAST` : sql`use_count DESC, name ASC`}
    LIMIT ${input.limit}
  `

  return rows.map(toPlace)
}

export async function nearbyPlaces(input: NearbyPlacesInput): Promise<PlaceSummary[]> {
  const rows = await sql<PlaceRow[]>`
    SELECT
      id,
      name,
      alt_names,
      category,
      area,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      ST_Distance(point, ST_MakePoint(${input.lng}, ${input.lat})::geography) AS distance_m
    FROM places
    WHERE ST_DWithin(
      point,
      ST_MakePoint(${input.lng}, ${input.lat})::geography,
      ${input.radiusM}
    )
    ORDER BY point <-> ST_MakePoint(${input.lng}, ${input.lat})::geography
    LIMIT ${input.limit}
  `

  return rows.map(toPlace)
}

export async function findPlaceById(id: string): Promise<PlaceSummary | null> {
  const [row] = await sql<PlaceRow[]>`
    SELECT
      id,
      name,
      alt_names,
      category,
      area,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      NULL::float8 AS distance_m
    FROM places
    WHERE id = ${id}
    LIMIT 1
  `
  return row ? toPlace(row) : null
}

export async function reversePlace(
  lat: number,
  lng: number,
  radiusM: number,
): Promise<PlaceSummary | null> {
  const [row] = await sql<PlaceRow[]>`
    SELECT
      id,
      name,
      alt_names,
      category,
      area,
      ST_Y(point::geometry) AS lat,
      ST_X(point::geometry) AS lng,
      ST_Distance(point, ST_MakePoint(${lng}, ${lat})::geography) AS distance_m
    FROM places
    WHERE ST_DWithin(point, ST_MakePoint(${lng}, ${lat})::geography, ${radiusM})
    ORDER BY point <-> ST_MakePoint(${lng}, ${lat})::geography
    LIMIT 1
  `
  return row ? toPlace(row) : null
}
