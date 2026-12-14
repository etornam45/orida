import {
  REALTIME_CHANNEL_PREFIX,
  REALTIME_CLIENT_EVENTS,
  type RealtimeEnvelope,
} from '@orida/shared'
import { Elysia } from 'elysia'
import { sql } from '../../db/client'
import { logger } from '../../lib/logger'
import { auth } from '../../plugins/auth'
import * as ordersRepo from '../orders/orders.repo'
import * as trackingService from '../tracking/tracking.service'

interface Sendable {
  send(data: string): void
}

interface Client {
  ws: Sendable
  userId: string
  channels: Set<string>
}

const clients = new WeakMap<object, Client>()
const channels = new Map<string, Set<Client>>()
let listening = false
let unlisten: (() => Promise<void>) | null = null
let heartbeat: ReturnType<typeof setInterval> | null = null

function subscribe(client: Client, channel: string): void {
  if (client.channels.has(channel)) return
  client.channels.add(channel)
  const set = channels.get(channel) ?? new Set<Client>()
  set.add(client)
  channels.set(channel, set)
}

function unsubscribeAll(client: Client): void {
  for (const channel of client.channels) {
    const set = channels.get(channel)
    if (!set) continue
    set.delete(client)
    if (set.size === 0) channels.delete(channel)
  }
  client.channels.clear()
}

function send(ws: Sendable, type: string, data?: unknown, id?: string): void {
  ws.send(JSON.stringify({ t: type, id, d: data }))
}

function deny(ws: Sendable & { raw: { terminate(): void } }): void {
  send(ws, 'error', { code: 'UNAUTHENTICATED' })
  const raw = ws.raw
  setTimeout(() => raw.terminate(), 50)
}

async function subscribeOrders(client: Client): Promise<void> {
  const rows = await sql<{ id: string }[]>`
    SELECT id
    FROM orders
    WHERE (customer_id = ${client.userId} OR rider_id = ${client.userId})
      AND status IN ('confirmed', 'in_transit')
  `
  for (const row of rows) subscribe(client, `${REALTIME_CHANNEL_PREFIX.order}${row.id}`)
}

export const wsRoutes = new Elysia({ detail: { tags: ['Realtime'] } }).use(auth).ws('/v1/ws', {
  detail: {
    summary: 'Realtime WebSocket gateway',
    security: [{ bearer: [] }],
  },
  async open(ws) {
    const query = ws.data.query as Record<string, string | undefined>
    const headers = ws.data.headers as Record<string, string | undefined>
    const token = query.token ?? headers.authorization?.replace(/^Bearer\s+/i, '')

    if (!token) {
      deny(ws)
      return
    }

    const claims = await ws.data.jwt.verify(token)
    if (!claims) {
      deny(ws)
      return
    }
    if (
      claims.typ !== 'access' ||
      typeof claims.sub !== 'string' ||
      typeof claims.role !== 'string'
    ) {
      deny(ws)
      return
    }

    const client: Client = {
      ws,
      userId: claims.sub,
      channels: new Set(),
    }
    clients.set(ws.raw as unknown as object, client)
    subscribe(client, `${REALTIME_CHANNEL_PREFIX.user}${client.userId}`)

    try {
      await subscribeOrders(client)
    } catch (error) {
      logger.warn('ws.subscribe_orders_failed', { error: String(error) })
    }
  },

  async message(ws, raw) {
    const client = clients.get(ws.raw as unknown as object)
    if (!client) return
    let frame: { t?: string; type?: string; id?: string; d?: unknown; payload?: unknown }
    try {
      frame = typeof raw === 'string' ? JSON.parse(raw) : (raw as typeof frame)
    } catch {
      return
    }
    if (!frame || typeof frame !== 'object') return

    const type = frame.t ?? frame.type
    switch (type) {
      case REALTIME_CLIENT_EVENTS.ping:
        send(ws, 'pong', undefined, frame.id)
        return
      case REALTIME_CLIENT_EVENTS.sync:
        await subscribeOrders(client)
        return
      case REALTIME_CLIENT_EVENTS.feed: {
        try {
          const profile = await ordersRepo.findRiderProfile(client.userId)
          if (profile?.status === 'approved') {
            subscribe(client, `${REALTIME_CHANNEL_PREFIX.riderFeed}global`)
          }
        } catch (error) {
          logger.warn('ws.feed_subscribe_failed', { error: String(error) })
        }
        return
      }
      case REALTIME_CLIENT_EVENTS.ack:
        return
      case REALTIME_CLIENT_EVENTS.loc: {
        const payload = (frame.d ?? frame.payload) as
          | trackingService.LocationFrame
          | trackingService.LocationFrame[]
        if (!payload) return
        try {
          await trackingService.recordLocations(client.userId, payload)
        } catch (error) {
          logger.warn('ws.location_failed', { error: String(error) })
        }
        return
      }
      default:
        return
    }
  },

  close(ws) {
    const client = clients.get(ws.raw as unknown as object)
    if (client) unsubscribeAll(client)
    clients.delete(ws.raw as unknown as object)
  },
})

export function startRealtimeListener(): void {
  if (listening) return
  listening = true

  const meta = sql.listen('events', (payload) => {
    let envelope: RealtimeEnvelope
    try {
      envelope = JSON.parse(payload)
    } catch {
      return
    }
    const subscribers = channels.get(envelope.channel)
    if (!subscribers) return
    const frame = JSON.stringify({ t: envelope.type, id: envelope.id, d: envelope.data })
    for (const client of subscribers) {
      try {
        client.ws.send(frame)
      } catch {
        // The socket will be cleaned up by the close handler.
      }
    }
  })

  unlisten = async () => {
    const resolved = await meta
    await resolved.unlisten()
  }

  heartbeat = setInterval(() => {
    for (const set of channels.values()) {
      for (const client of set) {
        try {
          client.ws.send(JSON.stringify({ t: 'ping' }))
        } catch {
          // closed socket
        }
      }
    }
  }, 30_000)
  ;(heartbeat as unknown as { unref?: () => void }).unref?.()
}

export async function stopRealtimeListener(): Promise<void> {
  if (heartbeat) clearInterval(heartbeat)
  heartbeat = null
  listening = false
  if (unlisten) await unlisten()
  unlisten = null
  channels.clear()
}
