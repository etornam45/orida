import {
  ApiError,
  normalizePhone,
  OTP_MAX_ATTEMPTS,
  OTP_REQUEST_WINDOW_MS,
  OTP_REQUESTS_PER_IP_PER_HOUR,
  OTP_REQUESTS_PER_WINDOW,
  OTP_TTL_MS,
  PhoneError,
} from '@orida/shared'
import { env } from '../../config/env'
import { db, sql } from '../../db/client'
import { generateOtpCode, hashOtp, openOtp, sealOtp, verifyOtp } from '../../lib/otp'
import { checkRateLimit } from '../../lib/rate-limit'
import { generateOpaqueToken, hashToken, newId } from '../../lib/tokens'
import { enqueue } from '../../queue/enqueue'
import * as repo from './auth.repo'
import type { PublicUser, RequestOtpResult, VerifyOtpInput } from './auth.types'

function requirePhone(input: string): string {
  try {
    return normalizePhone(input)
  } catch (error) {
    if (error instanceof PhoneError) throw new ApiError('INVALID_PHONE', 422, error.message)
    throw error
  }
}

export function toPublicUser(user: repo.UserRow): PublicUser {
  return {
    id: user.id,
    phone: user.phoneE164,
    fullName: user.fullName,
    role: user.role,
    avatarUrl: user.avatarUrl,
    language: user.language,
    signupChannel: user.signupChannel,
    ratingAvg: user.ratingAvg,
    ratingCount: user.ratingCount,
    isBlocked: user.isBlocked,
    createdAt: user.createdAt.toISOString(),
  }
}

async function createRefreshSession(
  tx: repo.Tx,
  userId: string,
  deviceId: string | undefined,
  familyId = newId(),
) {
  const tokenId = newId()
  const refreshToken = generateOpaqueToken()
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000)

  await repo.createRefreshToken(tx, {
    id: tokenId,
    userId,
    tokenHash: hashToken(refreshToken),
    familyId,
    deviceId,
    expiresAt,
  })

  return { tokenId, refreshToken, familyId, refreshExpiresAt: expiresAt.toISOString() }
}

function blockedError(): ApiError {
  return ApiError.forbidden('Your account is blocked. Contact Orida support.')
}

function isListedAdmin(phoneE164: string): boolean {
  return env.ADMIN_PHONES.some((entry) => {
    try {
      return normalizePhone(entry) === phoneE164
    } catch {
      return entry === phoneE164
    }
  })
}

async function withListedAdminRole(tx: repo.Tx, user: repo.UserRow): Promise<repo.UserRow> {
  if (user.role === 'admin' || !isListedAdmin(user.phoneE164)) return user
  return repo.setUserRole(tx, user.id, 'admin')
}

function otpExpiryPhrase(expiresAt: Date): string {
  const minutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 60_000))
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'}`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? '' : 's'}`
}

export async function requestOtp(
  phoneInput: string,
  ip: string,
  options: { resend?: boolean } = {},
): Promise<RequestOtpResult> {
  const phone = requirePhone(phoneInput)
  const resend = options.resend === true

  if (!resend) {
    const existing = await repo.findLatestOtp(phone)
    if (
      existing &&
      existing.expiresAt.getTime() > Date.now() &&
      existing.attempts < OTP_MAX_ATTEMPTS
    ) {
      const ipLimit = await checkRateLimit(
        `otp:ip:${ip}`,
        OTP_REQUESTS_PER_IP_PER_HOUR,
        60 * 60 * 1000,
      )
      if (!ipLimit.allowed) {
        throw new ApiError('OTP_RATE_LIMITED', 429, 'Too many codes requested.', {
          retryAfterSeconds: Math.ceil(ipLimit.retryAfterMs / 1000),
        })
      }

      const code = openOtp(existing.codeEnc)
      if (code) {
        await enqueue(
          sql,
          'notify.sms',
          {
            to: phone,
            kind: 'otp',
            message: `Your Orida code is ${code}. It expires in ${otpExpiryPhrase(existing.expiresAt)}.`,
          },
          { key: `otp-sms:${existing.id}`, priority: 10, maxAttempts: 3 },
        )
      }

      return { sent: true, expiresAt: existing.expiresAt.toISOString() }
    }
  }

  const windowStart = new Date(Date.now() - OTP_REQUEST_WINDOW_MS)
  const recent = await repo.countRecentOtps(phone, windowStart)
  if (recent >= OTP_REQUESTS_PER_WINDOW) {
    const oldest = await repo.oldestRecentOtpAt(phone, windowStart)
    const retryAfterMs = oldest
      ? Math.max(0, oldest.getTime() + OTP_REQUEST_WINDOW_MS - Date.now())
      : OTP_REQUEST_WINDOW_MS
    throw new ApiError('OTP_RATE_LIMITED', 429, 'Too many codes requested.', {
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    })
  }

  const ipLimit = await checkRateLimit(`otp:ip:${ip}`, OTP_REQUESTS_PER_IP_PER_HOUR, 60 * 60 * 1000)
  if (!ipLimit.allowed) {
    throw new ApiError('OTP_RATE_LIMITED', 429, 'Too many codes requested.', {
      retryAfterSeconds: Math.ceil(ipLimit.retryAfterMs / 1000),
    })
  }

  const code = generateOtpCode()
  const codeHash = await hashOtp(code)
  const id = newId()
  const expiresAt = new Date(Date.now() + OTP_TTL_MS)

  await repo.insertOtp({
    id,
    phoneE164: phone,
    codeHash,
    codeEnc: sealOtp(code),
    expiresAt,
  })

  await enqueue(
    sql,
    'notify.sms',
    {
      to: phone,
      kind: 'otp',
      message: `Your Orida code is ${code}. It expires in ${otpExpiryPhrase(expiresAt)}.`,
    },
    { key: `otp-sms:${id}`, priority: 10, maxAttempts: 3 },
  )

  return { sent: true, expiresAt: expiresAt.toISOString() }
}

const ADMIN_OTP_MIN_MINUTES = 1
const ADMIN_OTP_MAX_MINUTES = 30 * 24 * 60

function requireExpiryMinutes(expiresInMinutes: number): number {
  if (
    !Number.isFinite(expiresInMinutes) ||
    !Number.isInteger(expiresInMinutes) ||
    expiresInMinutes < ADMIN_OTP_MIN_MINUTES ||
    expiresInMinutes > ADMIN_OTP_MAX_MINUTES
  ) {
    throw ApiError.validation('Expiry must be between 1 and 43200 minutes')
  }
  return expiresInMinutes
}

/** Latest live login code for admin display, if one can still be opened. */
export async function peekLiveOtp(
  phoneInput: string,
): Promise<{ code: string; expiresAt: string } | null> {
  const phone = requirePhone(phoneInput)
  const existing = await repo.findLatestOtp(phone)
  if (
    !existing ||
    existing.expiresAt.getTime() <= Date.now() ||
    existing.attempts >= OTP_MAX_ATTEMPTS
  ) {
    return null
  }

  const code = openOtp(existing.codeEnc)
  if (!code) return null

  return { code, expiresAt: existing.expiresAt.toISOString() }
}

/** Admin-issued login code: custom expiry, no rate limit, no SMS. */
export async function issueAdminOtp(
  phoneInput: string,
  expiresInMinutes: number,
): Promise<{ code: string; expiresAt: string }> {
  const phone = requirePhone(phoneInput)
  const minutes = requireExpiryMinutes(expiresInMinutes)
  const code = generateOtpCode()
  const codeHash = await hashOtp(code)
  const id = newId()
  const expiresAt = new Date(Date.now() + minutes * 60_000)

  await repo.insertOtp({
    id,
    phoneE164: phone,
    codeHash,
    codeEnc: sealOtp(code),
    expiresAt,
  })

  return { code, expiresAt: expiresAt.toISOString() }
}

/** Texts an already-issued admin OTP. Does not mint a new code. */
export async function sendAdminOtpSms(
  phoneInput: string,
  code: string,
): Promise<{ sent: true; expiresAt: string }> {
  const phone = requirePhone(phoneInput)
  const otp = await repo.findLatestOtp(phone)
  if (!otp || otp.expiresAt.getTime() <= Date.now()) {
    throw new ApiError('OTP_EXPIRED', 401, 'This code has expired. Generate a new one.')
  }

  const valid = await verifyOtp(code, otp.codeHash)
  if (!valid) {
    throw new ApiError('INVALID_OTP', 401, 'Incorrect code')
  }

  await enqueue(
    sql,
    'notify.sms',
    {
      to: phone,
      kind: 'otp',
      message: `Your Orida code is ${code}. It expires in ${otpExpiryPhrase(otp.expiresAt)}.`,
    },
    { key: `otp-sms:${otp.id}`, priority: 10, maxAttempts: 3 },
  )

  return { sent: true, expiresAt: otp.expiresAt.toISOString() }
}

export interface VerifiedSession {
  user: repo.UserRow
  refreshToken: string
  refreshExpiresAt: string
  familyId: string
}

export async function verifyOtpCode(input: VerifyOtpInput): Promise<VerifiedSession> {
  const phone = requirePhone(input.phone)

  const outcome = await db.transaction(async (tx) => {
    const otp = await repo.findLatestOtpForUpdate(tx, phone)

    if (!otp) return { kind: 'expired' as const }
    if (otp.expiresAt.getTime() <= Date.now()) return { kind: 'expired' as const }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) return { kind: 'too_many' as const }

    const valid = await verifyOtp(input.code, otp.codeHash)
    if (!valid) {
      const attempts = await repo.incrementOtpAttempts(tx, otp.id)
      return { kind: 'invalid' as const, attempts }
    }

    await repo.consumeOtp(tx, otp.id)
    const user = await withListedAdminRole(tx, await repo.upsertUser(tx, phone))
    if (user.isBlocked) return { kind: 'blocked' as const }
    const session = await createRefreshSession(tx, user.id, input.deviceId)

    return { kind: 'ok' as const, user, ...session }
  })

  if (outcome.kind === 'blocked') throw blockedError()
  if (outcome.kind === 'expired') {
    throw new ApiError('OTP_EXPIRED', 401, 'This code has expired. Request a new one.')
  }
  if (outcome.kind === 'too_many') {
    throw new ApiError('OTP_TOO_MANY_ATTEMPTS', 401, 'Too many attempts. Request a new code.')
  }
  if (outcome.kind === 'invalid') {
    throw new ApiError('INVALID_OTP', 401, 'Incorrect code', {
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - outcome.attempts),
    })
  }

  return {
    user: outcome.user,
    refreshToken: outcome.refreshToken,
    refreshExpiresAt: outcome.refreshExpiresAt,
    familyId: outcome.familyId,
  }
}

export async function refreshSession(refreshToken: string): Promise<VerifiedSession> {
  const tokenHash = hashToken(refreshToken)

  const outcome = await db.transaction(async (tx) => {
    const existing = await repo.findRefreshTokenForUpdate(tx, tokenHash)
    if (!existing) return { kind: 'invalid' as const }

    if (existing.revokedAt || existing.replacedBy) {
      await repo.revokeTokenFamily(tx, existing.familyId)
      return { kind: 'reused' as const }
    }

    if (existing.expiresAt.getTime() <= Date.now()) return { kind: 'invalid' as const }

    const found = await repo.findUserById(tx, existing.userId)
    if (!found) return { kind: 'invalid' as const }
    if (found.isBlocked) return { kind: 'blocked' as const }
    const user = await withListedAdminRole(tx, found)

    const session = await createRefreshSession(
      tx,
      user.id,
      existing.deviceId ?? undefined,
      existing.familyId,
    )
    await repo.markRefreshTokenRotated(tx, existing.id, session.tokenId)

    return { kind: 'ok' as const, user, ...session }
  })

  if (outcome.kind === 'blocked') throw blockedError()
  if (outcome.kind === 'reused') {
    throw new ApiError('REFRESH_TOKEN_REUSED', 401, 'Session revoked. Please sign in again.')
  }
  if (outcome.kind === 'invalid') {
    throw new ApiError('REFRESH_TOKEN_INVALID', 401, 'Invalid or expired session')
  }

  return {
    user: outcome.user,
    refreshToken: outcome.refreshToken,
    refreshExpiresAt: outcome.refreshExpiresAt,
    familyId: outcome.familyId,
  }
}

export async function logout(refreshToken: string): Promise<void> {
  const tokenHash = hashToken(refreshToken)
  await db.transaction(async (tx) => {
    const existing = await repo.findRefreshTokenForUpdate(tx, tokenHash)
    if (existing) await repo.revokeTokenFamily(tx, existing.familyId)
  })
}
