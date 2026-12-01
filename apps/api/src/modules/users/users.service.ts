import { ApiError } from '@orida/shared'
import { eq, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { refreshTokens, users } from '../../db/schema'
import { toPublicUser } from '../auth/auth.service'
import type { MeUser, PublicUser } from '../auth/auth.types'
import * as ridersRepo from '../riders/riders.repo'

async function requireUser(id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)
  if (!row) throw ApiError.notFound('User not found')
  return row
}

export async function getMe(id: string): Promise<MeUser> {
  const user = await requireUser(id)
  const profile = await ridersRepo.findProfile(id)
  return {
    ...toPublicUser(user),
    rider: profile ? { status: profile.status, isOnline: profile.isOnline } : null,
  }
}

export interface UpdateMeInput {
  fullName?: string | null
  avatarUrl?: string | null
  language?: string
  momoNetwork?: string | null
}

export async function updateMe(id: string, input: UpdateMeInput): Promise<PublicUser> {
  const [row] = await db
    .update(users)
    .set({
      ...(input.fullName === undefined ? {} : { fullName: input.fullName }),
      ...(input.avatarUrl === undefined ? {} : { avatarUrl: input.avatarUrl }),
      ...(input.language === undefined ? {} : { language: input.language }),
      ...(input.momoNetwork === undefined ? {} : { momoNetwork: input.momoNetwork }),
      updatedAt: sql`now()`,
    })
    .where(eq(users.id, id))
    .returning()
  if (!row) throw ApiError.notFound('User not found')
  return toPublicUser(row)
}

export async function setPushToken(id: string, pushToken: string | null): Promise<void> {
  await db.update(users).set({ pushToken, updatedAt: sql`now()` }).where(eq(users.id, id))
}

export async function deleteAccount(id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: sql`now()` })
      .where(sql`${refreshTokens.userId} = ${id} AND ${refreshTokens.revokedAt} IS NULL`)

    await tx
      .update(users)
      .set({
        phoneE164: `deleted:${id}`,
        fullName: null,
        avatarUrl: null,
        pushToken: null,
        momoNetwork: null,
        isBlocked: true,
        updatedAt: sql`now()`,
      })
      .where(eq(users.id, id))
  })
}
