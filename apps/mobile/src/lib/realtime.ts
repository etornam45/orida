import { REALTIME_CLIENT_EVENTS, REALTIME_EVENTS, RealtimeClient } from '@orida/shared'
import { API_URL } from './api'
import { useSession } from './session'

export function realtimeUrl(): string {
  const base = new URL(API_URL)
  const protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${base.host}/v1/ws`
}

let connected = false

export const realtime = new RealtimeClient({
  url: realtimeUrl(),
  getToken: () => useSession.getState().session?.tokens.accessToken ?? null,
  onStatusChange: (status) => {
    connected = status === 'connected'
    if (connected) pushFeed()
  },
})

function pushFeed(): void {
  if (!connected) return
  realtime.send(REALTIME_CLIENT_EVENTS.feed)
}

export interface LocationSample {
  lat: number
  lng: number
  acc?: number
  spd?: number
  ts: number
}

export function sendLocation(sample: LocationSample): boolean {
  if (!connected) return false
  realtime.send(REALTIME_CLIENT_EVENTS.loc, {
    lat: sample.lat,
    lng: sample.lng,
    acc: sample.acc,
    spd: sample.spd,
    ts: sample.ts,
  })
  return true
}

export async function sendLocationOnce(sample: LocationSample): Promise<void> {
  if (sendLocation(sample)) return
  const token = useSession.getState().session?.tokens.accessToken
  if (!token) return
  const url = new URL(realtimeUrl())
  url.searchParams.set('token', token)
  await new Promise<void>((resolve) => {
    const socket = new WebSocket(url.toString())
    const timer = setTimeout(() => {
      socket.close()
      resolve()
    }, 4000)
    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          t: 'loc',
          d: {
            lat: sample.lat,
            lng: sample.lng,
            acc: sample.acc,
            spd: sample.spd,
            ts: sample.ts,
          },
        }),
      )
      clearTimeout(timer)
      socket.close()
      resolve()
    }
    socket.onerror = () => {
      clearTimeout(timer)
      resolve()
    }
  })
}

export function onRealtime(listener: (event: string, payload: unknown) => void): () => void {
  const events = [
    REALTIME_EVENTS.requestNew,
    REALTIME_EVENTS.requestClosed,
    REALTIME_EVENTS.offerNew,
    REALTIME_EVENTS.offerCountered,
    REALTIME_EVENTS.offerExpired,
    REALTIME_EVENTS.orderConfirmed,
    REALTIME_EVENTS.orderStatus,
    REALTIME_EVENTS.walletUpdated,
    REALTIME_EVENTS.topupSucceeded,
    REALTIME_EVENTS.topupFailed,
    REALTIME_EVENTS.riderLocation,
  ]
  const stops = events.map((event) =>
    realtime.subscribe(event, (payload) => listener(event, payload)),
  )
  return () => {
    for (const stop of stops) stop()
  }
}
