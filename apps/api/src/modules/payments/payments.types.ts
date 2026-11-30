import type { MomoNetwork } from '@orida/shared'

export interface ChargeMomoInput {
  amount: number
  currency: 'GHS'
  network: MomoNetwork
  msisdn: string
  reference: string
  email?: string
}

export interface ChargeMomoResult {
  providerTxnId?: string
  status: 'pending' | 'failed'
  message?: string
}

export type VerifyStatus = 'succeeded' | 'failed' | 'pending'

export interface WebhookEvent {
  provider: string
  eventId: string
  type: 'topup.succeeded' | 'topup.failed'
  reference: string
  amount?: number
  providerTxnId?: string
  failureReason?: string
  raw: unknown
}

export interface PaymentProvider {
  readonly name: string
  chargeMomo(input: ChargeMomoInput): Promise<ChargeMomoResult>
  verify(reference: string): Promise<VerifyStatus>
  parseWebhook(input: { headers: Headers; rawBody: string }): Promise<WebhookEvent | null>
}
