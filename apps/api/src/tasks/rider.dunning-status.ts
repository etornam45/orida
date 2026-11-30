import { logger } from '../lib/logger'
import * as walletService from '../modules/wallet/wallet.service'
import type { TaskDef } from '../queue/types'

export const riderDunningStatus: TaskDef = {
  async run() {
    const result = await walletService.applyDunningStatus()
    if (result.restricted > 0 || result.blocked > 0) {
      logger.warn('dunning.status_applied', result)
    }
  },
}
