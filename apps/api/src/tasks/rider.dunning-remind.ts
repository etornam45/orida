import { sql } from '../db/client'
import * as walletService from '../modules/wallet/wallet.service'
import { enqueue } from '../queue/enqueue'
import type { TaskDef } from '../queue/types'

export const riderDunningRemind: TaskDef = {
  async run() {
    const wallets = await walletService.listNegativeWallets()
    for (const wallet of wallets) {
      await enqueue(
        sql,
        'notify.push',
        {
          userId: wallet.riderId,
          type: 'wallet.dunning',
          owed: Math.max(0, -wallet.balance),
        },
        { key: `dunning-remind:${wallet.riderId}:${new Date().toISOString().slice(0, 10)}` },
      )
    }
  },
}
