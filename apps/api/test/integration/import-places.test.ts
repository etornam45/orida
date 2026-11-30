import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { unlink } from 'node:fs/promises'
import { sql } from '../../src/db/client'
import { DEFAULT_SNAPSHOT, importPlacesFromFile } from '../../src/scripts/import-places'
import { resetDatabase } from '../helpers'

const tempFiles: string[] = []

function snapshot(features: unknown[]): string {
  return JSON.stringify({ type: 'FeatureCollection', features })
}

function feature(osmRef: string, name: string, lng: number, lat: number) {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    properties: { osmRef, name, altNames: [], category: 'market', area: 'Kumasi' },
  }
}

async function writeTemp(content: string): Promise<string> {
  const path = `/tmp/orida-places-${crypto.randomUUID()}.geojson`
  await Bun.write(path, content)
  tempFiles.push(path)
  return path
}

beforeEach(async () => {
  await resetDatabase()
})

afterEach(async () => {
  for (const path of tempFiles.splice(0)) await unlink(path).catch(() => {})
})

describe('place importer', () => {
  it('imports and updates places from a snapshot', async () => {
    const path = await writeTemp(snapshot([feature('node/1', 'Kejetia Market', -1.6244, 6.6885)]))

    const first = await importPlacesFromFile(path)
    expect(first).toEqual({ total: 1, inserted: 1, updated: 0, skipped: 0 })

    const [place] = await sql<{ name: string; source: string; lat: number }[]>`
      SELECT name, source, ST_Y(point::geometry) AS lat FROM places WHERE osm_ref = 'node/1'
    `
    expect(place?.name).toBe('Kejetia Market')
    expect(place?.source).toBe('osm')
    expect(Number(place?.lat)).toBeCloseTo(6.6885, 4)

    await Bun.write(path, snapshot([feature('node/1', 'Kejetia Central Market', -1.6244, 6.6885)]))
    const second = await importPlacesFromFile(path)
    expect(second).toEqual({ total: 1, inserted: 0, updated: 1, skipped: 0 })

    const [updated] = await sql<{ name: string }[]>`
      SELECT name FROM places WHERE osm_ref = 'node/1'
    `
    expect(updated?.name).toBe('Kejetia Central Market')
  })

  it('does not overwrite locked places', async () => {
    const path = await writeTemp(snapshot([feature('node/2', 'Locked Place', -1.62, 6.69)]))
    await importPlacesFromFile(path)
    await sql`UPDATE places SET locked = true, name = 'Manual Name' WHERE osm_ref = 'node/2'`

    const result = await importPlacesFromFile(path)
    expect(result.skipped).toBe(1)

    const [place] = await sql<{ name: string }[]>`
      SELECT name FROM places WHERE osm_ref = 'node/2'
    `
    expect(place?.name).toBe('Manual Name')
  })

  it('imports the committed Kumasi snapshot', async () => {
    const result = await importPlacesFromFile(DEFAULT_SNAPSHOT)
    expect(result.total).toBeGreaterThan(2_000)
    expect(result.inserted).toBe(result.total)

    const [kejetia] = await sql<{ name: string; category: string; area: string | null }[]>`
      SELECT name, category, area FROM places WHERE name = 'Kejetia Market' LIMIT 1
    `
    expect(kejetia?.name).toBe('Kejetia Market')
    expect(kejetia?.category).toBe('market')

    const [count] = await sql<{ count: string }[]>`SELECT count(*)::text AS count FROM places`
    expect(Number(count?.count)).toBe(result.total)
  })
})
