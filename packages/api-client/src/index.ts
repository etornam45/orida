import { treaty } from '@elysiajs/eden'
import type { App } from '../../../apps/api/src/index'

export type Api = ReturnType<typeof createApi>

/**
 * Creates a typed Eden Treaty client for the Orida API.
 * The token getter is called per request so refreshed tokens are picked up automatically.
 */
export function createApi(baseUrl: string, getToken: () => string | null) {
  return treaty<App>(baseUrl, {
    headers: () => {
      const token = getToken()
      return token ? { authorization: `Bearer ${token}` } : {}
    },
  })
}
