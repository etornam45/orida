import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { app } from '../../src/app'
import { resetRateLimits } from '../../src/lib/rate-limit'
import { startRealtimeListener, stopRealtimeListener } from '../../src/modules/realtime/gateway'
import { apiRequest, loginAs, loginAsRider, resetDatabase } from '../helpers'

const kejetia = { lat: 6.6885, lng: -1.6244 }
const asafo = { lat: 6.6833, lng: -1.6122 }

let instance: ReturnType<typeof app.listen>
let port: number

async function connect(token: string): Promise<{
  ws: WebSocket
  messages: Record<string, unknown>[]
}> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/v1/ws?token=${token}`)
  const messages: Record<string, unknown>[] = []
  ws.onmessage = (event) => {
    messages.push(JSON.parse(String(event.data)))
  }
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = () => reject(new Error('ws failed to open'))
  })
  return { ws, messages }
}

async function waitForFrame(
  messages: Record<string, unknown>[],
  type: string,
): Promise<Record<string, unknown>> {
  const deadline = Date.now() + 4000
  while (Date.now() < deadline) {
    const frame = messages.find((item) => item.t === type)
    if (frame) return frame
    await Bun.sleep(50)
  }
  throw new Error(`no ${type} frame received`)
}

beforeAll(async () => {
  await resetRateLimits()
  await resetDatabase()
  startRealtimeListener()
  instance = app.listen({ port: 0, hostname: '127.0.0.1' })
  port = instance.server?.port ?? 0
})

afterAll(async () => {
  await Bun.sleep(300)
  await instance.stop()
  await stopRealtimeListener()
})

describe('realtime gateway', () => {
  it('rejects a connection without a token', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/v1/ws`)
    const messages: Record<string, unknown>[] = []
    ws.onmessage = (event) => messages.push(JSON.parse(String(event.data)))
    await waitForFrame(messages, 'error')
    ws.close()
    expect(messages[0]?.d).toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('publishes rider location to the order channel', async () => {
    const customer = await loginAs()
    const rider = await loginAsRider()

    const created = await apiRequest('/v1/orders', {
      method: 'POST',
      token: customer.token,
      body: {
        pickup: { ...kejetia, text: 'Kejetia' },
        dropoff: { ...asafo, text: 'Asafo' },
        packageSize: 'small',
        receiverName: 'Ama Mensah',
        receiverPhone: '0241234567',
      },
    })
    expect(created.status).toBe(201)

    const offer = await apiRequest(`/v1/orders/${created.body.id}/offers`, {
      method: 'POST',
      token: rider.token,
      body: { price: 500, etaMinutes: 20 },
    })
    expect(offer.status).toBe(201)

    const accepted = await apiRequest(
      `/v1/orders/${created.body.id}/offers/${offer.body.id}/accept`,
      { method: 'POST', token: customer.token },
    )
    expect(accepted.status).toBe(200)

    const customerWs = await connect(customer.token)
    const riderWs = await connect(rider.token)
    await Bun.sleep(200)

    riderWs.ws.send(JSON.stringify({ t: 'loc', d: { lat: 6.69, lng: -1.62, acc: 12, spd: 4 } }))

    const frame = await waitForFrame(customerWs.messages, 'rider.location')
    expect(frame.d).toMatchObject({ lat: 6.69, lng: -1.62 })

    customerWs.ws.close()
    riderWs.ws.close()
  })

  it('subscribes to the rider feed only after an approved client sends feed', async () => {
    const customer = await loginAs()
    const rider = await loginAsRider()
    const pending = await loginAsRider(undefined, { approved: false })
    const riderWs = await connect(rider.token)
    const pendingWs = await connect(pending.token)

    const first = await apiRequest('/v1/orders', {
      method: 'POST',
      token: customer.token,
      body: {
        pickup: { ...kejetia, text: 'Kejetia' },
        dropoff: { ...asafo, text: 'Asafo' },
        packageSize: 'small',
        receiverName: 'Ama Mensah',
        receiverPhone: '0241234567',
      },
    })
    expect(first.status).toBe(201)
    await Bun.sleep(800)
    expect(riderWs.messages.some((item) => item.t === 'request.new')).toBe(false)

    riderWs.ws.send(JSON.stringify({ t: 'feed' }))
    pendingWs.ws.send(JSON.stringify({ t: 'feed' }))
    await Bun.sleep(200)

    const sender = await loginAs()
    const second = await apiRequest('/v1/orders', {
      method: 'POST',
      token: sender.token,
      body: {
        pickup: { ...kejetia, text: 'Kejetia' },
        dropoff: { ...asafo, text: 'Asafo' },
        packageSize: 'small',
        receiverName: 'Kofi Mensah',
        receiverPhone: '0241234568',
      },
    })
    expect(second.status).toBe(201)

    const frame = await waitForFrame(riderWs.messages, 'request.new')
    expect(frame.d).toMatchObject({ orderId: second.body.id })
    expect(
      riderWs.messages.some(
        (item) =>
          item.t === 'request.new' && (item.d as { orderId?: string }).orderId === first.body.id,
      ),
    ).toBe(false)

    await Bun.sleep(400)
    expect(pendingWs.messages.some((item) => item.t === 'request.new')).toBe(false)

    riderWs.ws.close()
    pendingWs.ws.close()
  })
})
