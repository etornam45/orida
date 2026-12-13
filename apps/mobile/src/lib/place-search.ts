import { haversineMeters, MAPBOX_DEDUP_RADIUS_M } from '@orida/shared'
import type { PlaceSummary } from './types'

/** Catalog rows first, then Mapbox rows that are not near a catalog hit. */
export function mergePlaceResults(
  catalog: PlaceSummary[],
  mapbox: PlaceSummary[],
): PlaceSummary[] {
  const catalogRows = catalog.map((place) => ({ ...place, source: place.source ?? 'catalog' }))
  const extras = mapbox.filter((hit) =>
    catalogRows.every(
      (place) => haversineMeters(place, hit) > MAPBOX_DEDUP_RADIUS_M,
    ),
  )
  return [...catalogRows, ...extras.map((place) => ({ ...place, source: 'mapbox' as const }))]
}
