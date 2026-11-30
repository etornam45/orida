import { ApiError } from '@orida/shared'
import { env } from '../../../config/env'
import type { PaymentProvider } from '../payments.types'
import { devProvider } from './dev.provider'
import { hubtelProvider } from './hubtel.provider'
import { paystackProvider } from './paystack.provider'

const providers: Record<string, PaymentProvider> = {
  dev: devProvider,
  paystack: paystackProvider,
  hubtel: hubtelProvider,
}

export function getPaymentProvider(name?: string): PaymentProvider {
  const provider = providers[name ?? env.PAYMENT_PROVIDER]
  if (!provider) throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Unknown payment provider')
  return provider
}
