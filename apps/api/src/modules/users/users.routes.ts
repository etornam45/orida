import { Elysia, t } from 'elysia'
import { auth } from '../../plugins/auth'
import * as service from './users.service'

export const userRoutes = new Elysia({ prefix: '/me' })
  .use(auth)
  .get('/', ({ user }) => service.getMe(user.id), { auth: true })
  .patch('/', ({ user, body }) => service.updateMe(user.id, body), {
    auth: true,
    body: t.Object({
      fullName: t.Optional(t.Union([t.String({ maxLength: 120 }), t.Null()])),
      avatarUrl: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
      language: t.Optional(t.Union([t.Literal('en'), t.Literal('tw')])),
      momoNetwork: t.Optional(
        t.Union([t.Literal('mtn'), t.Literal('telecel'), t.Literal('at'), t.Null()]),
      ),
    }),
  })
  .put(
    '/push-token',
    async ({ user, body }) => {
      await service.setPushToken(user.id, body.pushToken)
      return { ok: true }
    },
    {
      auth: true,
      body: t.Object({
        pushToken: t.Union([t.String({ maxLength: 500 }), t.Null()]),
      }),
    },
  )
  .delete(
    '/',
    async ({ user, set }) => {
      await service.deleteAccount(user.id)
      set.status = 204
      return null
    },
    { auth: true },
  )
