import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import postgres from 'postgres'
import { env } from '../config/env'

const MIGRATIONS_DIR = join(import.meta.dir, '..', 'db', 'migrations')
const ADVISORY_LOCK_KEY = 727274

/**
 * Splits a SQL file into statements without breaking on semicolons inside
 * single-quoted strings, dollar-quoted bodies, or line comments.
 */
export function splitStatements(source: string): string[] {
  const statements: string[] = []
  let current = ''
  let i = 0

  while (i < source.length) {
    const char = source[i]
    const next = source[i + 1]

    if (char === '-' && next === '-') {
      while (i < source.length && source[i] !== '\n') i += 1
      current += '\n'
      continue
    }

    if (char === "'") {
      current += char
      i += 1
      while (i < source.length) {
        const inner = source[i]
        current += inner
        if (inner === "'") {
          if (source[i + 1] === "'") {
            current += source[i + 1]
            i += 2
            continue
          }
          i += 1
          break
        }
        i += 1
      }
      continue
    }

    if (char === '$') {
      const tagMatch = source.slice(i).match(/^\$[A-Za-z0-9_]*\$/)
      if (tagMatch) {
        const tag = tagMatch[0]
        current += tag
        i += tag.length
        const end = source.indexOf(tag, i)
        if (end === -1) {
          current += source.slice(i)
          break
        }
        current += source.slice(i, end + tag.length)
        i = end + tag.length
        continue
      }
    }

    if (char === ';') {
      const trimmed = current.trim()
      if (trimmed) statements.push(trimmed)
      current = ''
      i += 1
      continue
    }

    current += char
    i += 1
  }

  const trimmed = current.trim()
  if (trimmed) statements.push(trimmed)
  return statements
}

export const DEFAULT_TEST_DATABASE_URL = 'postgres://orida:orida@localhost:55432/orida_test'

export async function runMigrations(databaseUrl = env.DATABASE_URL): Promise<string[]> {
  const client = postgres(databaseUrl, { max: 1, onnotice: () => {} })
  const applied: string[] = []

  try {
    await client`SELECT pg_advisory_lock(${ADVISORY_LOCK_KEY})`
    await client`
      CREATE TABLE IF NOT EXISTS _migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `

    const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort()
    const rows = await client<{ name: string }[]>`SELECT name FROM _migrations`
    const done = new Set(rows.map((row) => row.name))

    for (const file of files) {
      if (done.has(file)) continue

      const source = await readFile(join(MIGRATIONS_DIR, file), 'utf8')
      const statements = splitStatements(source)

      await client.begin(async (tx) => {
        for (const statement of statements) {
          await tx.unsafe(statement)
        }
        await tx`INSERT INTO _migrations (name) VALUES (${file})`
      })

      applied.push(file)
    }
  } finally {
    await client`SELECT pg_advisory_unlock(${ADVISORY_LOCK_KEY})`.catch(() => {})
    await client.end({ timeout: 5 })
  }

  return applied
}

if (import.meta.main) {
  const useTestDatabase = Bun.argv.includes('--test')
  const databaseUrl = useTestDatabase
    ? (Bun.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL)
    : env.DATABASE_URL

  try {
    const applied = await runMigrations(databaseUrl)
    if (applied.length === 0) {
      console.log('Database is up to date')
    } else {
      console.log(`Applied migrations: ${applied.join(', ')}`)
    }
    process.exit(0)
  } catch (error) {
    console.error('Migration failed:', error)
    process.exit(1)
  }
}
