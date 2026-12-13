import { env } from '../config/env'
import { sql } from '../db/client'
import { logger } from '../lib/logger'
import type { TaskDef } from '../queue/types'

interface NotifyPushPayload {
  userId: string
  type: string
  orderId?: string
  title?: string
  body?: string
  data?: Record<string, unknown>
}

const MESSAGES: Record<string, { title: string; body: string }> = {
  'wallet.dunning': {
    title: 'Wallet balance is negative',
    body: 'Top up to keep accepting deliveries.',
  },
  'order.confirmed': { title: 'Order confirmed', body: 'Your rider is on the way.' },
  'order.status': { title: 'Order update', body: 'Your delivery status changed.' },
  'order.cancelled': {
    title: 'Delivery cancelled',
    body: 'This delivery was cancelled.',
  },
  'offer.countered': {
    title: 'Counter offer',
    body: 'A customer countered your offer. Open Orida to answer.',
  },
  'offer.new': { title: 'New offer', body: 'A rider made an offer on your order.' },
  'request.new': { title: 'New delivery nearby', body: 'Open Orida to view the request.' },
}

export const notifyPush: TaskDef = {
  async run(payload: NotifyPushPayload) {
    if (!payload?.userId) return

    const [user] = await sql<{ push_token: string | null }[]>`
      SELECT push_token FROM users WHERE id = ${payload.userId} LIMIT 1
    `
    if (!user?.push_token) return

    const message = MESSAGES[payload.type] ?? {
      title: payload.title ?? 'Orida',
      body: payload.body ?? 'You have a new notification.',
    }

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify({
        to: user.push_token,
        title: payload.title ?? message.title,
        body: payload.body ?? message.body,
        sound: 'default',
        data: { type: payload.type, orderId: payload.orderId, ...payload.data },
      }),
      signal: AbortSignal.timeout(10_000),
    })

    if (!response.ok) {
      throw new Error(`Expo push failed with ${response.status}`)
    }

    const result = (await response.json()) as { data?: { status?: string; message?: string }[] }
    const ticket = result.data?.[0]
    if (ticket?.status === 'error') {
      logger.warn('push.ticket_error', { userId: payload.userId, message: ticket.message })
    }
  },
}
