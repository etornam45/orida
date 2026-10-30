import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { env } from '../config/env'
import * as schema from './schema'

export const sql = postgres(env.DATABASE_URL, {
  max: env.NODE_ENV === 'test' ? 5 : 10,
  onnotice: () => {},
})

export const db = drizzle(sql, { schema })

export type Db = typeof db

export async function closeDb(): Promise<void> {
  await sql.end({ timeout: 5 })
}
