import { logger } from '../lib/logger'
import * as walletService from '../modules/wallet/wallet.service'
import type { TaskDef } from '../queue/types'

export const riderCreditReview: TaskDef = {
  async run() {
    const result = await walletService.applyCreditReview()
    logger.info('rider.credit_review', result)
  },
}
