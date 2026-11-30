import type { PaymentProvider } from '../payments.types'

/**
 * Development-only provider. Simulates an instant successful MoMo approval so
 * the full wallet flow can be exercised without external credentials.
 */
export const devProvider: PaymentProvider = {
  name: 'dev',

  async chargeMomo(input) {
    return { providerTxnId: `dev_${input.reference}`, status: 'pending' }
  },

  async verify() {
    return 'succeeded'
  },

  async parseWebhook() {
    return null
  },
}
