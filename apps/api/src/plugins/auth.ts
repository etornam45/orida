import { jwt } from '@elysiajs/jwt'
import { ApiError, type UserRole } from '@orida/shared'
import { Elysia } from 'elysia'
import { env } from '../config/env'
import { sql } from '../db/client'
import { isUuid } from '../lib/ids'

export interface AuthUser {
  id: string
  role: UserRole
  sid: string | undefined
}

/** Anyone using the app. A rider is a profile, not a role, and an admin can do the same things. */
export const memberRoles: UserRole[] = ['customer', 'rider', 'admin']

export const auth = new Elysia({ name: 'auth' })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .macro({
    auth: (roles: UserRole[] | true) => ({
      detail: {
        security: [{ bearer: [] }],
      },
      resolve: async ({ jwt, headers }) => {
        const header = headers.authorization
        if (!header?.startsWith('Bearer ')) throw ApiError.unauthenticated()

        const claims = await jwt.verify(header.slice('Bearer '.length))
        if (!claims) throw ApiError.unauthenticated('Invalid or expired access token')
        if (claims.typ !== 'access' || typeof claims.sub !== 'string') {
          throw ApiError.unauthenticated('Invalid or expired access token')
        }

        const role = claims.role as UserRole
        if (roles !== true && !roles.includes(role)) throw ApiError.forbidden()

        if (!isUuid(claims.sub)) throw ApiError.unauthenticated('Invalid or expired access token')
        const [account] = await sql<{ id: string }[]>`
          SELECT id FROM users WHERE id = ${claims.sub} LIMIT 1
        `
        if (!account) throw ApiError.unauthenticated('Invalid or expired access token')

        return {
          user: {
            id: claims.sub,
            role,
            sid: typeof claims.sid === 'string' ? claims.sid : undefined,
          } satisfies AuthUser,
        }
      },
    }),
  })
