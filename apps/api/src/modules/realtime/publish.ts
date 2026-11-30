import type { RealtimeEnvelope } from '@orida/shared'
import { sql } from '../../db/client'
import { logger } from '../../lib/logger'

/**
 * Publishes a domain event to other API instances through PostgreSQL NOTIFY.
 * Must be called after the transaction commits so subscribers never observe
 * events for rolled-back state. Payloads are kept small (< ~8 KB NOTIFY limit).
 */
export async function publish(
  channel: string,
  type: string,
  data: unknown,
  id?: string,
): Promise<void> {
  const envelope: RealtimeEnvelope =
    id === undefined ? { channel, type, data } : { channel, type, data, id }
  try {
    await sql`SELECT pg_notify('events', ${JSON.stringify(envelope)})`
  } catch (error) {
    logger.warn('realtime.publish_failed', { channel, type, error: String(error) })
  }
}

export function publishUser(
  userId: string,
  type: string,
  data: unknown,
  id?: string,
): Promise<void> {
  return publish(`user:${userId}`, type, data, id)
}

export function publishOrder(
  orderId: string,
  type: string,
  data: unknown,
  id?: string,
): Promise<void> {
  return publish(`order:${orderId}`, type, data, id)
}

export function publishRiderFeed(type: string, data: unknown, id?: string): Promise<void> {
  return publish('rider-feed:global', type, data, id)
}
