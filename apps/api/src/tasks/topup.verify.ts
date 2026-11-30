import { isUuid } from '../lib/ids'
import * as paymentsService from '../modules/payments/payments.service'
import type { TaskDef } from '../queue/types'

export const topupVerify: TaskDef = {
  run: async (payload) => {
    const topupId = payload?.topupId
    if (typeof topupId !== 'string' || !isUuid(topupId)) return
    const step = Number.isInteger(payload?.step) ? Number(payload.step) : 0
    await paymentsService.verifyTopup(topupId, step)
  },
}
