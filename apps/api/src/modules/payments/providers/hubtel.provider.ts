import { ApiError } from '@orida/shared'
import { env } from '../../../config/env'
import type { PaymentProvider } from '../payments.types'

export const hubtelProvider: PaymentProvider = {
  name: 'hubtel',

  async chargeMomo() {
    if (!env.HUBTEL_CLIENT_ID || !env.HUBTEL_CLIENT_SECRET) {
      throw new ApiError('PAYMENT_PROVIDER_ERROR', 502, 'Hubtel is not configured')
    }
    throw new ApiError(
      'PAYMENT_PROVIDER_ERROR',
      502,
      'Hubtel mobile money collection is not enabled in this deployment',
    )
  },

  async verify() {
    return 'pending'
  },

  async parseWebhook() {
    return null
  },
}
