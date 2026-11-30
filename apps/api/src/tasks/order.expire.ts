import { sql } from '../db/client'
import { isUuid } from '../lib/ids'
import * as offersRepo from '../modules/offers/offers.repo'
import * as repo from '../modules/orders/orders.repo'
import { ORDER_EVENT } from '../modules/orders/orders.types'
import { cancelJob } from '../queue/enqueue'
import type { TaskDef } from '../queue/types'

export const orderExpire: TaskDef = {
  run: async (payload) => {
    const orderId = payload?.orderId
    if (typeof orderId !== 'string' || !isUuid(orderId)) return

    await sql.begin(async (tx) => {
      const order = await repo.findByIdForUpdate(tx, orderId)
      if (order?.status !== 'searching') return
      if (new Date(order.search_expires_at).getTime() > Date.now()) return

      await repo.markExpired(tx, orderId)
      const closedOfferIds = await offersRepo.closePendingForOrder(tx, orderId, 'expired')

      await repo.insertEvent(tx, {
        orderId,
        type: ORDER_EVENT.expired,
        data: { closedOffers: closedOfferIds.length },
      })

      await cancelJob(tx, `order-widen:${orderId}`)
      for (const offerId of closedOfferIds) {
        await cancelJob(tx, `offer-expire:${offerId}`)
      }
    })
  },
}
