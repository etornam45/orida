export type RealtimeListener<T = unknown> = (payload: T) => void

export const REALTIME_CHANNEL_PREFIX = {
  user: 'user:',
  order: 'order:',
  riderFeed: 'rider-feed:',
} as const

export const REALTIME_EVENTS = {
  requestNew: 'request.new',
  requestClosed: 'request.closed',
  offerNew: 'offer.new',
  offerCountered: 'offer.countered',
  offerExpired: 'offer.expired',
  orderConfirmed: 'order.confirmed',
  orderStatus: 'order.status',
  walletUpdated: 'wallet.updated',
  topupSucceeded: 'topup.succeeded',
  topupFailed: 'topup.failed',
  riderLocation: 'rider.location',
} as const

export type RealtimeEvent = (typeof REALTIME_EVENTS)[keyof typeof REALTIME_EVENTS]

export const REALTIME_CLIENT_EVENTS = {
  loc: 'loc',
  ack: 'ack',
  sync: 'sync',
  ping: 'ping',
  feed: 'feed',
} as const

export type RealtimeClientEvent =
  (typeof REALTIME_CLIENT_EVENTS)[keyof typeof REALTIME_CLIENT_EVENTS]

export interface RealtimeFrame<T = unknown> {
  t: string
  id?: string
  d?: T
}

export interface RealtimeEnvelope {
  channel: string
  type: RealtimeEvent | string
  data: unknown
  id?: string
}

export interface RealtimeConfig {
  url: string
  getToken: () => string | null | Promise<string | null>
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected' | 'reconnecting') => void
  maxReconnectDelayMs?: number
}

export interface OfflineAction<T = unknown> {
  id: string
  idempotencyKey: string
  action: string
  payload: T
  createdAt: number
  retries: number
}

/**
 * X-01 RealtimeClient
 * Reconnection with exponential backoff & jitter, subscription management,
 * and sync replay support.
 */
export class RealtimeClient {
  private ws: WebSocket | null = null
  private listeners = new Map<string, Set<RealtimeListener>>()
  private reconnectAttempts = 0
  private maxReconnectDelayMs: number
  private isExplicitlyClosed = false
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null

  constructor(private config: RealtimeConfig) {
    this.maxReconnectDelayMs = config.maxReconnectDelayMs ?? 15_000
  }

  connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return
    }

    this.isExplicitlyClosed = false
    this.config.onStatusChange?.(this.reconnectAttempts === 0 ? 'connecting' : 'reconnecting')

    void this.initSocket()
  }

  private async initSocket(): Promise<void> {
    try {
      const token = await this.config.getToken()
      const url = new URL(this.config.url)
      if (token) {
        url.searchParams.set('token', token)
      }

      this.ws = new WebSocket(url.toString())

      this.ws.onopen = () => {
        this.reconnectAttempts = 0
        this.config.onStatusChange?.('connected')
        // Resubscribe or replay sync if necessary
      }

      this.ws.onmessage = (event) => {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
          const type = data?.t || data?.type || data?.event
          if (type) {
            this.emit(type, data.payload ?? data.d ?? data.data ?? data)
          }
        } catch {
          // ignore non-json messages
        }
      }

      this.ws.onclose = () => {
        this.ws = null
        this.config.onStatusChange?.('disconnected')
        if (!this.isExplicitlyClosed) {
          this.scheduleReconnect()
        }
      }

      this.ws.onerror = () => {
        // error handling - close will trigger reconnect
      }
    } catch {
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectAttempts++
    // Exponential backoff with jitter
    const delay = Math.min(
      this.maxReconnectDelayMs,
      Math.floor(Math.random() * 1000 + 1.5 ** Math.min(this.reconnectAttempts, 8) * 500),
    )
    this.reconnectTimer = setTimeout(() => {
      this.connect()
    }, delay)
  }

  subscribe<T = unknown>(event: string, listener: RealtimeListener<T>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    const set = this.listeners.get(event)!
    set.add(listener as RealtimeListener)

    return () => {
      set.delete(listener as RealtimeListener)
      if (set.size === 0) {
        this.listeners.delete(event)
      }
    }
  }

  emit(event: string, payload: unknown): void {
    const set = this.listeners.get(event)
    if (set) {
      for (const listener of set) {
        try {
          listener(payload)
        } catch (err) {
          console.error(`Error in realtime listener for ${event}:`, err)
        }
      }
    }
  }

  send(type: string, payload?: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const frame = payload === undefined ? { t: type } : { t: type, d: payload }
      this.ws.send(JSON.stringify(frame))
    }
  }

  close(): void {
    this.isExplicitlyClosed = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.config.onStatusChange?.('disconnected')
  }
}
