import { customType } from 'drizzle-orm/pg-core'

/**
 * PostGIS geography(Point,4326). Values are WKT strings such as "POINT(lng lat)".
 * Reads/writes are handled by PostGIS casts in raw SQL; the phase-0 code does not mutate these columns.
 */
export const geographyPoint = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'geography(Point,4326)'
  },
})
