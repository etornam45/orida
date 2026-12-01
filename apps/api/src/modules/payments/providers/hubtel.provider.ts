import { ApiError, type MomoNetwork } from '@orida/shared'
import { env } from '../../../config/env'
import { logger } from '../../../lib/logger'
import type {
  ChargeMomoInput,
  PaymentProvider,
  VerifyStatus,
  WebhookEvent,
} from '../payments.types'

const RECEIVE_MONEY_URL = 'https://rmp.hubtel.com/merchantaccount/merchants'
const STATUS_URL = 'https://api-txnstatus.hubtel.com/transactions'
const REQUEST_TIMEOUT_MS = 15_000

// Hubtel still names the Telecel and AirtelTigo channels after their former brands.
const CHANNEL: Record<MomoNetwork, string> = {
  mtn: 'mtn-gh',
  telecel: 'vodafone-gh',
  at: 'tigo-gh',
}

// Hubtel answers this code when the prompt was sent to the customer and approval is pending.
const AWAITING_APPROVAL = '0001'
const SUCCESS = '0000'

interface Credentials {
  clientId: string
  clientSecret: string
  merchantAccount: string
}

interface ReceiveMoneyResponse {
  ResponseCode?: string
  Message?: string
  Data?: { TransactionId?: string }
}

interface StatusResponse {
  responseCode?: string
  message?: string
  data?: { status?: string; transactionId?: string }
}

interface CallbackBody {
  ResponseCode?: string
  Message?: string
  Data?: {
    Amount?: number
    ClientReference?: string
    TransactionId?: string
    Description?: string
  }
}

function credentials(): Credentials {
  const { HUBTEL_CLIENT_ID, HUBTEL_CLIENT_SECRET, HUBTEL_MERCHANT_ACCOUNT } = env
  if (!HUBTEL_CLIENT_ID || !HUBTEL_CLIENT_SECRET || !HUBTEL_MERCHANT_ACCOUNT) {
    throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Hubtel is not configured')
  }
  return {
    clientId: HUBTEL_CLIENT_ID,
    clientSecret: HUBTEL_CLIENT_SECRET,
    merchantAccount: HUBTEL_MERCHANT_ACCOUNT,
  }
}

function authorization(creds: Credentials): string {
  return `Basic ${btoa(`${creds.clientId}:${creds.clientSecret}`)}`
}

// Hubtel wants the number in international form without the plus sign: 233XXXXXXXXX.
function customerMsisdn(msisdn: string): string {
  const digits = msisdn.replace(/[^\d]/g, '')
  if (digits.startsWith('233')) return digits
  return `233${digits.replace(/^0/, '')}`
}

async function fetchJson<T>(url: string, init: RequestInit, creds: Credentials): Promise<T | null> {
  const response = await fetch(url, {
    ...init,
    headers: {
      authorization: authorization(creds),
      'content-type': 'application/json',
      accept: 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const payload = (await response.json().catch(() => null)) as T | null
  if (!response.ok && !payload) {
    throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Payment provider request failed', {
      providerStatus: response.status,
    })
  }
  return payload
}

// The transaction status API is the source of truth: the callback itself is unsigned.
async function fetchStatus(reference: string): Promise<VerifyStatus> {
  const creds = credentials()
  const url = `${STATUS_URL}/${encodeURIComponent(creds.merchantAccount)}/status?clientReference=${encodeURIComponent(reference)}`
  const payload = await fetchJson<StatusResponse>(url, { method: 'GET' }, creds)
  switch (payload?.data?.status?.toLowerCase()) {
    case 'paid':
      return 'succeeded'
    case 'refunded':
      return 'failed'
    default:
      return 'pending'
  }
}

export const hubtelProvider: PaymentProvider = {
  name: 'hubtel',

  async chargeMomo(input: ChargeMomoInput) {
    const creds = credentials()
    const callbackUrl = env.HUBTEL_CALLBACK_URL
    if (!callbackUrl) {
      throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Hubtel callback URL is not configured')
    }

    const payload = await fetchJson<ReceiveMoneyResponse>(
      `${RECEIVE_MONEY_URL}/${encodeURIComponent(creds.merchantAccount)}/receive/mobilemoney`,
      {
        method: 'POST',
        body: JSON.stringify({
          CustomerName: 'Orida rider',
          CustomerMsisdn: customerMsisdn(input.msisdn),
          CustomerEmail: input.email ?? '',
          Channel: CHANNEL[input.network],
          // Hubtel takes the amount in cedis; ours is in pesewas.
          Amount: Number((input.amount / 100).toFixed(2)),
          PrimaryCallbackUrl: callbackUrl,
          Description: 'Orida wallet top-up',
          ClientReference: input.reference,
        }),
      },
      creds,
    )

    const code = payload?.ResponseCode
    const providerTxnId = payload?.Data?.TransactionId
    if (code === AWAITING_APPROVAL || code === SUCCESS) {
      return { providerTxnId, status: 'pending' }
    }
    logger.warn('hubtel.charge_rejected', { code, message: payload?.Message })
    return {
      providerTxnId,
      status: 'failed',
      message: payload?.Message ?? 'The mobile money charge failed',
    }
  },

  async verify(reference: string) {
    return fetchStatus(reference)
  },

  async parseWebhook({ rawBody }): Promise<WebhookEvent | null> {
    let body: CallbackBody
    try {
      body = JSON.parse(rawBody) as CallbackBody
    } catch {
      return null
    }

    const data = body.Data
    const reference = data?.ClientReference
    if (!reference) return null

    // Anyone can post to the callback URL, so a result only counts once Hubtel confirms it.
    let status: VerifyStatus
    try {
      status = await fetchStatus(reference)
    } catch (error) {
      logger.warn('hubtel.webhook_verify_failed', { reference, error: String(error) })
      return null
    }

    // A success claim needs Hubtel to say Paid. A failure claim stands unless Hubtel says Paid.
    const succeeded = body.ResponseCode === SUCCESS
    if (succeeded !== (status === 'succeeded')) return null

    return {
      provider: 'hubtel',
      eventId: `${data?.TransactionId ?? reference}:${succeeded ? 'succeeded' : 'failed'}`,
      type: succeeded ? 'topup.succeeded' : 'topup.failed',
      reference,
      amount: data?.Amount === undefined ? undefined : Math.round(data.Amount * 100),
      providerTxnId: data?.TransactionId,
      failureReason: succeeded ? undefined : (body.Message ?? 'The mobile money payment failed'),
      raw: body,
    }
  },
}
