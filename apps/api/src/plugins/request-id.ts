import { Elysia } from 'elysia'

export const requestId = new Elysia({ name: 'request-id' })
  .derive({ as: 'global' }, ({ request }) => {
    const incoming = request.headers.get('x-request-id')
    return { requestId: incoming && incoming.length <= 128 ? incoming : crypto.randomUUID() }
  })
  .onAfterHandle({ as: 'global' }, ({ requestId, set }) => {
    set.headers['x-request-id'] = requestId
  })
