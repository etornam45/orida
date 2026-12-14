import { and, count, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { type Db, db } from '../../db/client'
import { otpCodes, refreshTokens, users } from '../../db/schema'

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export type UserRow = typeof users.$inferSelect
export type RefreshTokenRow = typeof refreshTokens.$inferSelect

export async function countRecentOtps(phoneE164: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(otpCodes)
    .where(and(eq(otpCodes.phoneE164, phoneE164), gt(otpCodes.createdAt, since)))
  return Number(row?.value ?? 0)
}

/** When the oldest code in the window was sent, so the caller can say when another is allowed. */
export async function oldestRecentOtpAt(phoneE164: string, since: Date): Promise<Date | null> {
  const [row] = await db
    .select({ createdAt: otpCodes.createdAt })
    .from(otpCodes)
    .where(and(eq(otpCodes.phoneE164, phoneE164), gt(otpCodes.createdAt, since)))
    .orderBy(otpCodes.createdAt)
    .limit(1)
  return row?.createdAt ?? null
}

export async function insertOtp(values: typeof otpCodes.$inferInsert): Promise<void> {
  await db.insert(otpCodes).values(values)
}

export async function findLatestOtp(phoneE164: string) {
  const [row] = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.phoneE164, phoneE164), isNull(otpCodes.consumedAt)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1)
  return row
}

export async function findLatestOtpForUpdate(tx: Tx, phoneE164: string) {
  const [row] = await tx
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.phoneE164, phoneE164), isNull(otpCodes.consumedAt)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1)
    .for('update')
  return row
}

export async function incrementOtpAttempts(tx: Tx, id: string): Promise<number> {
  const [row] = await tx
    .update(otpCodes)
    .set({ attempts: sql`${otpCodes.attempts} + 1` })
    .where(eq(otpCodes.id, id))
    .returning({ attempts: otpCodes.attempts })
  return row?.attempts ?? 0
}

export async function consumeOtp(tx: Tx, id: string): Promise<void> {
  await tx.update(otpCodes).set({ consumedAt: sql`now()` }).where(eq(otpCodes.id, id))
}

export async function upsertUser(tx: Tx, phoneE164: string): Promise<UserRow> {
  const [row] = await tx
    .insert(users)
    .values({ id: Bun.randomUUIDv7(), phoneE164 })
    .onConflictDoUpdate({
      target: users.phoneE164,
      set: { updatedAt: sql`now()` },
    })
    .returning()
  if (!row) throw new Error('Failed to upsert user')
  return row
}

export async function setUserRole(tx: Tx, id: string, role: UserRow['role']): Promise<UserRow> {
  const [row] = await tx
    .update(users)
    .set({ role, updatedAt: sql`now()` })
    .where(eq(users.id, id))
    .returning()
  if (!row) throw new Error('Failed to update user role')
  return row
}

export async function findUserById(tx: Tx, id: string): Promise<UserRow | undefined> {
  const [row] = await tx.select().from(users).where(eq(users.id, id)).limit(1)
  return row
}

export async function createRefreshToken(
  tx: Tx,
  values: typeof refreshTokens.$inferInsert,
): Promise<void> {
  await tx.insert(refreshTokens).values(values)
}

export async function findRefreshTokenForUpdate(
  tx: Tx,
  tokenHash: string,
): Promise<RefreshTokenRow | undefined> {
  const [row] = await tx
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, tokenHash))
    .limit(1)
    .for('update')
  return row
}

export async function markRefreshTokenRotated(
  tx: Tx,
  id: string,
  replacedBy: string,
): Promise<void> {
  await tx
    .update(refreshTokens)
    .set({ revokedAt: sql`now()`, replacedBy })
    .where(eq(refreshTokens.id, id))
}

export async function revokeTokenFamily(tx: Tx, familyId: string): Promise<void> {
  await tx
    .update(refreshTokens)
    .set({ revokedAt: sql`now()` })
    .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)))
}
