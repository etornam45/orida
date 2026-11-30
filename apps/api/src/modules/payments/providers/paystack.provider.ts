import { ApiError, type MomoNetwork } from '@orida/shared'
import { env } from '../../../config/env'
import type { ChargeMomoInput, PaymentProvider, WebhookEvent } from '../payments.types'

const BASE_URL = 'https://api.paystack.co'

const NETWORK_MAP: Record<MomoNetwork, string> = {
  mtn: 'mtn',
  telecel: 'vod',
  at: 'atl',
}

interface PaystackEnvelope<T> {
  status: boolean
  message: string
  data: T
}

interface PaystackCharge {
  reference: string
  status: string
  id?: number
}

interface PaystackVerify {
  id?: number
  reference: string
  status: string
  amount: number
  currency: string
  gateway_response?: string
}

interface PaystackWebhookData {
  id?: number
  reference?: string
  status?: string
  amount?: number
  gateway_response?: string
}

async function hmacSha512Hex(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

async function request<T>(path: string, init: RequestInit): Promise<PaystackEnvelope<T>> {
  const secret = env.PAYSTACK_SECRET_KEY
  if (!secret) throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Paystack is not configured')

  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  })

  const payload = (await response.json().catch(() => null)) as PaystackEnvelope<T> | null
  if (!response.ok || !payload?.status) {
    throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Payment provider request failed', {
      providerStatus: response.status,
      message: payload?.message,
    })
  }
  return payload
}

export const paystackProvider: PaymentProvider = {
  name: 'paystack',

  async chargeMomo(input: ChargeMomoInput) {
    const envelope = await request<PaystackCharge>('/charge', {
      method: 'POST',
      body: JSON.stringify({
        email: input.email ?? `${input.reference}@topup.orida.app`,
        amount: input.amount,
        currency: input.currency,
        mobile_money: {
          phone: input.msisdn,
          provider: NETWORK_MAP[input.network],
        },
        reference: input.reference,
      }),
    })

    if (envelope.data.status === 'failed') {
      return {
        providerTxnId: String(envelope.data.id ?? ''),
        status: 'failed',
        message: envelope.message,
      }
    }
    return {
      providerTxnId: envelope.data.id ? String(envelope.data.id) : undefined,
      status: 'pending',
    }
  },

  async verify(reference: string) {
    const envelope = await request<PaystackVerify>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
      },
    )
    switch (envelope.data.status) {
      case 'success':
        return 'succeeded'
      case 'failed':
      case 'reversed':
        return 'failed'
      default:
        return 'pending'
    }
  },

  async parseWebhook({ headers, rawBody }): Promise<WebhookEvent | null> {
    const secret = env.PAYSTACK_WEBHOOK_SECRET ?? env.PAYSTACK_SECRET_KEY
    if (!secret) return null

    const provided = headers.get('x-paystack-signature')
    if (!provided) return null

    const expected = await hmacSha512Hex(secret, rawBody)
    if (provided.length !== expected.length) return null
    let mismatch = 0
    for (let i = 0; i < expected.length; i += 1) {
      mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i)
    }
    if (mismatch !== 0) return null

    let parsed: { event?: string; data?: PaystackWebhookData }
    try {
      parsed = JSON.parse(rawBody)
    } catch {
      return null
    }

    const data = parsed.data
    if (!data?.reference) return null

    const succeeded = parsed.event === 'charge.success'
    const failed = parsed.event === 'charge.failed'
    if (!succeeded && !failed) return null

    return {
      provider: 'paystack',
      eventId: String(data.id ?? `${data.reference}:${parsed.event}`),
      type: succeeded ? 'topup.succeeded' : 'topup.failed',
      reference: data.reference,
      amount: data.amount,
      providerTxnId: data.id ? String(data.id) : undefined,
      failureReason: data.gateway_response,
      raw: parsed,
    }
  },
}
