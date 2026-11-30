import { logger } from '../lib/logger'
import * as walletService from '../modules/wallet/wallet.service'
import type { TaskDef } from '../queue/types'

export const ledgerReconcile: TaskDef = {
  async run() {
    const drifts = await walletService.reconcile()
    logger.info('ledger.reconcile_done', {
      checked: drifts.length === 0 ? 'all' : drifts.length,
      drifts: drifts.length,
    })
  },
}
