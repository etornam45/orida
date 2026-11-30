import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import { closeDb, sql } from '../db/client'

const featureSchema = z.object({
  type: z.literal('Feature'),
  geometry: z.object({
    type: z.literal('Point'),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
  properties: z.object({
    osmRef: z.string().min(1),
    name: z.string().min(1),
    altNames: z.array(z.string()).default([]),
    category: z.string().min(1).nullable().optional(),
    area: z.string().min(1).nullable().optional(),
  }),
})

const collectionSchema = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(featureSchema),
})

export const DEFAULT_SNAPSHOT = resolve(import.meta.dir, '../../../../seeds/kumasi-places.geojson')

interface ImportRow {
  osm_ref: string
  name: string
  alt_names: string[]
  category: string | null
  area: string | null
  lng: number
  lat: number
}

export interface ImportResult {
  total: number
  inserted: number
  updated: number
  skipped: number
}

export async function importPlacesFromFile(filePath: string): Promise<ImportResult> {
  const source = await readFile(filePath, 'utf8')
  const parsed = collectionSchema.safeParse(JSON.parse(source))
  if (!parsed.success) {
    throw new Error(`Invalid place snapshot: ${parsed.error.message}`)
  }

  const rows: ImportRow[] = parsed.data.features.map((feature) => ({
    osm_ref: feature.properties.osmRef,
    name: feature.properties.name.trim(),
    alt_names: feature.properties.altNames,
    category: feature.properties.category ?? null,
    area: feature.properties.area ?? null,
    lng: feature.geometry.coordinates[0],
    lat: feature.geometry.coordinates[1],
  }))

  let inserted = 0
  let updated = 0
  let skipped = 0

  await sql.begin(async (tx) => {
    for (let index = 0; index < rows.length; index += 200) {
      const batch = rows.slice(index, index + 200)
      const result = await tx<{ inserted: boolean }[]>`
        INSERT INTO places (id, osm_ref, name, alt_names, category, point, area, source)
        SELECT
          gen_random_uuid(),
          v.osm_ref,
          v.name,
          ARRAY(SELECT jsonb_array_elements_text(v.alt_names)),
          v.category,
          ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
          v.area,
          'osm'
        FROM jsonb_to_recordset(${JSON.stringify(batch)}::jsonb) AS v(
          osm_ref text,
          name text,
          alt_names jsonb,
          category text,
          area text,
          lng float8,
          lat float8
        )
        ON CONFLICT (osm_ref) DO UPDATE SET
          name = EXCLUDED.name,
          alt_names = EXCLUDED.alt_names,
          category = EXCLUDED.category,
          point = EXCLUDED.point,
          area = EXCLUDED.area,
          source = EXCLUDED.source,
          updated_at = now()
        WHERE places.locked = false
        RETURNING (xmax = 0) AS inserted
      `

      for (const row of result) {
        if (row.inserted) inserted += 1
        else updated += 1
      }
      skipped += batch.length - result.length
    }
  })

  return { total: rows.length, inserted, updated, skipped }
}

if (import.meta.main) {
  const fileArgIndex = Bun.argv.indexOf('--file')
  const fileArg = fileArgIndex >= 0 ? Bun.argv[fileArgIndex + 1] : undefined
  const filePath = fileArg ? resolve(fileArg) : DEFAULT_SNAPSHOT

  try {
    console.log(`Importing places from ${filePath}`)
    const result = await importPlacesFromFile(filePath)
    console.log(
      `Imported ${result.total} places: ${result.inserted} inserted, ${result.updated} updated, ${result.skipped} locked/skipped`,
    )
    await closeDb()
    process.exit(0)
  } catch (error) {
    console.error('Place import failed:', error)
    await closeDb()
    process.exit(1)
  }
}
