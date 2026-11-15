import { treaty } from '@elysiajs/eden'
import type { App } from '../../../apps/api/src/index'
import type { AuthResult } from '../../../apps/api/src/modules/auth/auth.types'

export type ApiSession = AuthResult

export interface ApiClientOptions {
  getSession: () => ApiSession | null
  setSession: (session: ApiSession) => void | Promise<void>
  onSessionExpired?: () => void | Promise<void>
  /** Path prefix for auth routes, without a trailing slash. Defaults to `/v1/auth`. */
  authBasePath?: string
}

function requestPath(input: string | URL | Request, baseUrl: string): string {
  const raw =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
  try {
    return new URL(raw, baseUrl).pathname
  } catch {
    return raw
  }
}

/**
 * Creates a typed Eden Treaty client for the Orida API.
 *
 * The session getters are called per request so rotated tokens are picked up
 * automatically. A 401 response triggers one refresh attempt and retries the
 * original request with the new access token.
 */
export function createApi(baseUrl: string, options: ApiClientOptions) {
  const root = baseUrl.replace(/\/+$/, '')
  const authBasePath = (options.authBasePath ?? '/v1/auth').replace(/\/+$/, '')
  let refreshInFlight: Promise<boolean> | null = null

  async function refresh(): Promise<boolean> {
    if (refreshInFlight) return refreshInFlight

    refreshInFlight = (async () => {
      const current = options.getSession()
      if (!current) return false

      try {
        const response = await fetch(`${root}${authBasePath}/refresh`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ refreshToken: current.tokens.refreshToken }),
        })

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            await options.onSessionExpired?.()
          }
          return false
        }

        const session = (await response.json()) as ApiSession
        await options.setSession(session)
        return true
      } catch {
        return false
      }
    })()

    try {
      return await refreshInFlight
    } finally {
      refreshInFlight = null
    }
  }

  const client = treaty<App>(root, {
    headers: () => {
      const session = options.getSession()
      return session ? { authorization: `Bearer ${session.tokens.accessToken}` } : {}
    },
    fetcher: (async (input: string | URL | Request, init?: RequestInit) => {
      const response = await fetch(input, init)
      if (response.status !== 401) return response

      const path = requestPath(input, root)
      if (path.includes(`${authBasePath}/`)) return response

      const refreshed = await refresh()
      if (!refreshed) return response

      const headers = new Headers(init?.headers)
      const session = options.getSession()
      if (session) headers.set('authorization', `Bearer ${session.tokens.accessToken}`)
      return fetch(input, { ...init, headers })
    }) as typeof fetch,
    throwHttpError: false,
  })

  return { client, refresh }
}

export type Api = ReturnType<typeof createApi>['client']
