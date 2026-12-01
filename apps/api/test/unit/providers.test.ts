import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { env } from '../../src/config/env'
import { ArkeselSmsProvider, HubtelSmsProvider, MnotifySmsProvider } from '../../src/lib/sms'
import { hubtelProvider } from '../../src/modules/payments/providers/hubtel.provider'

interface Call {
  url: string
  init: RequestInit
}

const realFetch = globalThis.fetch
const mutable = env as unknown as Record<string, unknown>
const saved: Record<string, unknown> = {}
let calls: Call[] = []

function stubFetch(body: unknown, status = 200): void {
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} })
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
}

function setEnv(values: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(values)) {
    if (!(key in saved)) saved[key] = mutable[key]
    mutable[key] = value
  }
}

function headersOf(call: Call | undefined): Record<string, string> {
  return (call?.init.headers ?? {}) as Record<string, string>
}

function sent(call: Call | undefined): Record<string, unknown> {
  return JSON.parse(String(call?.init.body)) as Record<string, unknown>
}

beforeEach(() => {
  calls = []
})

afterEach(() => {
  globalThis.fetch = realFetch
  for (const [key, value] of Object.entries(saved)) mutable[key] = value
})

describe('SMS providers', () => {
  const message = { to: '+233241234567', message: 'Your code is 123456', kind: 'otp' }

  it('sends through Arkesel with the international number and api-key header', async () => {
    setEnv({ ARKESEL_API_KEY: 'ark-key', SMS_SENDER_ID: 'Orida' })
    stubFetch({ status: 'success' })
    await new ArkeselSmsProvider().send(message)

    expect(calls[0]?.url).toBe('https://sms.arkesel.com/api/v2/sms/send')
    expect(headersOf(calls[0])['api-key']).toBe('ark-key')
    expect(sent(calls[0])).toEqual({
      sender: 'Orida',
      message: message.message,
      recipients: ['233241234567'],
    })
  })

  it('fails when Arkesel rejects the message', async () => {
    setEnv({ ARKESEL_API_KEY: 'ark-key' })
    stubFetch({ status: 'error', message: 'Invalid sender' })
    await expect(new ArkeselSmsProvider().send(message)).rejects.toThrow('Invalid sender')
  })

  it('sends through mNotify with the local number', async () => {
    setEnv({ MNOTIFY_API_KEY: 'mn-key' })
    stubFetch({ status: 'success', code: '2000' })
    await new MnotifySmsProvider().send(message)

    expect(calls[0]?.url).toBe('https://api.mnotify.com/api/sms/quick?key=mn-key')
    expect(sent(calls[0]).recipient).toEqual(['0241234567'])
  })

  it('sends through Hubtel with basic auth and treats status 0 as accepted', async () => {
    setEnv({
      HUBTEL_SMS_CLIENT_ID: undefined,
      HUBTEL_SMS_CLIENT_SECRET: undefined,
      HUBTEL_CLIENT_ID: 'id',
      HUBTEL_CLIENT_SECRET: 'secret',
    })
    stubFetch({ status: 0 })
    await new HubtelSmsProvider().send(message)

    expect(headersOf(calls[0]).authorization).toBe(`Basic ${btoa('id:secret')}`)
    expect(sent(calls[0]).To).toBe('233241234567')
  })

  it('names the missing setting instead of calling the gateway', async () => {
    setEnv({ MNOTIFY_API_KEY: undefined })
    stubFetch({ status: 'success' })
    await expect(new MnotifySmsProvider().send(message)).rejects.toThrow('MNOTIFY_API_KEY')
    expect(calls).toHaveLength(0)
  })
})

describe('Hubtel payments', () => {
  const reference = 'a'.repeat(32)

  function configure(): void {
    setEnv({
      HUBTEL_CLIENT_ID: 'id',
      HUBTEL_CLIENT_SECRET: 'secret',
      HUBTEL_MERCHANT_ACCOUNT: '11684',
      HUBTEL_CALLBACK_URL: 'https://api.example.com/v1/webhooks/hubtel',
    })
  }

  it('charges in cedis on the right channel and reports a pending approval', async () => {
    configure()
    stubFetch({ ResponseCode: '0001', Data: { TransactionId: 'txn-1' } })
    const result = await hubtelProvider.chargeMomo({
      amount: 2550,
      currency: 'GHS',
      network: 'telecel',
      msisdn: '0201234567',
      reference,
    })

    expect(result).toEqual({ providerTxnId: 'txn-1', status: 'pending' })
    expect(calls[0]?.url).toContain('/merchants/11684/receive/mobilemoney')
    expect(sent(calls[0])).toMatchObject({
      Channel: 'vodafone-gh',
      CustomerMsisdn: '233201234567',
      Amount: 25.5,
      ClientReference: reference,
    })
  })

  it('reports a failed charge with the provider message', async () => {
    configure()
    stubFetch({ ResponseCode: '2001', Message: 'Insufficient funds' })
    const result = await hubtelProvider.chargeMomo({
      amount: 1000,
      currency: 'GHS',
      network: 'mtn',
      msisdn: '0241234567',
      reference,
    })
    expect(result.status).toBe('failed')
    expect(result.message).toBe('Insufficient funds')
  })

  it('verifies a payment through the status API', async () => {
    configure()
    stubFetch({ responseCode: '0000', data: { status: 'Paid' } })
    expect(await hubtelProvider.verify(reference)).toBe('succeeded')
    expect(calls[0]?.url).toContain(`/transactions/11684/status?clientReference=${reference}`)

    stubFetch({ responseCode: '0000', data: { status: 'Unpaid' } })
    expect(await hubtelProvider.verify(reference)).toBe('pending')
  })

  it('accepts a success callback only when Hubtel confirms the payment', async () => {
    configure()
    const rawBody = JSON.stringify({
      ResponseCode: '0000',
      Data: { Amount: 25.5, ClientReference: reference, TransactionId: 'txn-1' },
    })

    stubFetch({ data: { status: 'Paid' } })
    const event = await hubtelProvider.parseWebhook({ headers: new Headers(), rawBody })
    expect(event).toMatchObject({
      type: 'topup.succeeded',
      reference,
      amount: 2550,
      eventId: 'txn-1:succeeded',
    })

    stubFetch({ data: { status: 'Unpaid' } })
    expect(await hubtelProvider.parseWebhook({ headers: new Headers(), rawBody })).toBeNull()
  })

  it('turns a failure callback into a failed top-up unless the payment shows as paid', async () => {
    configure()
    const rawBody = JSON.stringify({
      ResponseCode: '2001',
      Message: 'Declined',
      Data: { ClientReference: reference, TransactionId: 'txn-2' },
    })

    stubFetch({ data: { status: 'Unpaid' } })
    const event = await hubtelProvider.parseWebhook({ headers: new Headers(), rawBody })
    expect(event).toMatchObject({ type: 'topup.failed', failureReason: 'Declined' })

    stubFetch({ data: { status: 'Paid' } })
    expect(await hubtelProvider.parseWebhook({ headers: new Headers(), rawBody })).toBeNull()
  })

  it('ignores callbacks with no client reference', async () => {
    configure()
    stubFetch({})
    const rawBody = JSON.stringify({ ResponseCode: '0000', Data: {} })
    expect(await hubtelProvider.parseWebhook({ headers: new Headers(), rawBody })).toBeNull()
    expect(calls).toHaveLength(0)
  })
})
