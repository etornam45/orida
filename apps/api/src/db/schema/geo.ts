import { sql } from 'drizzle-orm'
import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { geographyPoint } from './column-types'
import { users } from './users'

export const places = pgTable(
  'places',
  {
    id: uuid('id').primaryKey(),
    osmRef: text('osm_ref').unique(),
    name: text('name').notNull(),
    altNames: text('alt_names').array().notNull().default(sql`'{}'::text[]`),
    category: text('category'),
    point: geographyPoint('point').notNull(),
    area: text('area'),
    source: text('source').notNull(),
    locked: boolean('locked').notNull().default(false),
    useCount: integer('use_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('places_name_idx').on(table.name),
    index('places_point_idx').using('gist', table.point),
  ],
)

export const placeCandidates = pgTable('place_candidates', {
  id: uuid('id').primaryKey(),
  label: text('label').notNull(),
  point: geographyPoint('point').notNull(),
  orderCount: integer('order_count').notNull(),
  customerCount: integer('customer_count').notNull(),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const savedPlaces = pgTable(
  'saved_places',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    point: geographyPoint('point').notNull(),
    addressText: text('address_text').notNull(),
    landmark: text('landmark'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('saved_places_user_idx').on(table.userId, table.lastUsedAt)],
)
