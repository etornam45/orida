import { Elysia, t } from 'elysia'
import { env } from '../../config/env'
import { getClientIp, type RequestIpServer } from '../../lib/ip'
import { auth } from '../../plugins/auth'
import * as service from './auth.service'
import type { AuthResult } from './auth.types'

async function issueTokens(
  jwt: { sign: (payload: any) => Promise<string> },
  session: {
    user: Parameters<typeof service.toPublicUser>[0]
    refreshToken: string
    refreshExpiresAt: string
    familyId: string
  },
): Promise<AuthResult> {
  const accessToken = await jwt.sign({
    sub: session.user.id,
    role: session.user.role,
    sid: session.familyId,
    typ: 'access',
    exp: Math.floor(Date.now() / 1000) + env.ACCESS_TOKEN_TTL_SECONDS,
  })

  return {
    user: service.toPublicUser(session.user),
    tokens: {
      accessToken,
      refreshToken: session.refreshToken,
      refreshExpiresAt: session.refreshExpiresAt,
    },
  }
}

export const authRoutes = new Elysia({ prefix: '/auth', detail: { tags: ['Auth'] } })
  .use(auth)
  .post(
    '/otp/request',
    async ({ body, request, server }) => {
      const ip = getClientIp(request, server as RequestIpServer | undefined, env.TRUST_PROXY)
      return service.requestOtp(body.phone, ip, { resend: body.resend })
    },
    {
      detail: { summary: 'Request an OTP for phone login' },
      body: t.Object({
        phone: t.String({ minLength: 6, maxLength: 24 }),
        resend: t.Optional(t.Boolean()),
      }),
    },
  )
  .post(
    '/otp/verify',
    async ({ body, jwt }) => {
      const session = await service.verifyOtpCode(body)
      return issueTokens(jwt, session)
    },
    {
      detail: { summary: 'Verify OTP and issue access tokens' },
      body: t.Object({
        phone: t.String({ minLength: 6, maxLength: 24 }),
        code: t.String({ minLength: 6, maxLength: 6 }),
        deviceId: t.Optional(t.String({ maxLength: 128 })),
      }),
    },
  )
  .post(
    '/refresh',
    async ({ body, jwt }) => {
      const session = await service.refreshSession(body.refreshToken)
      return issueTokens(jwt, session)
    },
    {
      detail: { summary: 'Refresh an access token' },
      body: t.Object({
        refreshToken: t.String({ minLength: 20, maxLength: 256 }),
      }),
    },
  )
  .post(
    '/logout',
    async ({ body }) => {
      await service.logout(body.refreshToken)
      return { ok: true }
    },
    {
      detail: { summary: 'Revoke a refresh token' },
      body: t.Object({
        refreshToken: t.String({ minLength: 20, maxLength: 256 }),
      }),
    },
  )
