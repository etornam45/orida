import { afterEach, describe, expect, test } from 'bun:test'
import { type ApiSession, createApi } from './index'

const baseSession = (accessToken: string): ApiSession => ({
  user: {
    id: 'user-1',
    phone: '+233201234567',
    fullName: null,
    role: 'customer',
    avatarUrl: null,
    language: 'en',
    signupChannel: 'app',
    ratingAvg: '5.0',
    ratingCount: 0,
    isBlocked: false,
    createdAt: new Date(0).toISOString(),
  },
  tokens: {
    accessToken,
    refreshToken: 'refresh-1',
    refreshExpiresAt: new Date(Date.now() + 60_000).toISOString(),
  },
})

let server: ReturnType<typeof Bun.serve> | null = null

function startServer(handler: (request: Request) => Response | Promise<Response>) {
  server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handler })
  return `http://127.0.0.1:${server.port}`
}

afterEach(() => {
  server?.stop(true)
  server = null
})

describe('createApi', () => {
  test('refreshes under /v1/auth and retries the request once', async () => {
    const seen: string[] = []
    let refreshCount = 0
    const url = startServer((request) => {
      const { pathname } = new URL(request.url)
      seen.push(`${pathname} ${request.headers.get('authorization') ?? ''}`)

      if (pathname === '/v1/auth/refresh') {
        refreshCount += 1
        return Response.json(baseSession('new-token'))
      }

      if (request.headers.get('authorization') === 'Bearer new-token') {
        return Response.json(baseSession('new-token').user)
      }

      return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 })
    })

    let session = baseSession('stale-token')
    const { client } = createApi(url, {
      getSession: () => session,
      setSession: (next) => {
        session = next
      },
    })

    const result = await client.v1.me.get()
    expect(result.data?.id).toBe('user-1')
    expect(session.tokens.accessToken).toBe('new-token')
    expect(refreshCount).toBe(1)
    expect(seen).toEqual([
      '/v1/me Bearer stale-token',
      '/v1/auth/refresh ',
      '/v1/me Bearer new-token',
    ])
  })

  test('single-flights refresh for concurrent unauthorized requests', async () => {
    let refreshCount = 0
    const url = startServer(async (request) => {
      const { pathname } = new URL(request.url)

      if (pathname === '/v1/auth/refresh') {
        refreshCount += 1
        await Bun.sleep(25)
        return Response.json(baseSession('new-token'))
      }

      if (request.headers.get('authorization') === 'Bearer new-token') {
        return Response.json(baseSession('new-token').user)
      }

      return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 })
    })

    let session = baseSession('stale-token')
    const { client } = createApi(url, {
      getSession: () => session,
      setSession: (next) => {
        session = next
      },
    })

    const [first, second] = await Promise.all([client.v1.me.get(), client.v1.me.get()])
    expect(first.data?.id).toBe('user-1')
    expect(second.data?.id).toBe('user-1')
    expect(refreshCount).toBe(1)
  })

  test('calls onSessionExpired when refresh is rejected', async () => {
    const url = startServer((request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/v1/auth/refresh') {
        return Response.json({ code: 'INVALID_REFRESH_TOKEN' }, { status: 401 })
      }
      return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 })
    })

    let expired = 0
    const { client } = createApi(url, {
      getSession: () => baseSession('stale-token'),
      setSession: () => undefined,
      onSessionExpired: () => {
        expired += 1
      },
    })

    const result = await client.v1.me.get()
    expect(result.error).not.toBeNull()
    expect(expired).toBe(1)
  })
})
