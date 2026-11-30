import { sql } from '../db/client'
import { isUuid } from '../lib/ids'
import * as offersRepo from '../modules/offers/offers.repo'
import * as ordersRepo from '../modules/orders/orders.repo'
import { ORDER_EVENT } from '../modules/orders/orders.types'
import type { TaskDef } from '../queue/types'

export const offerExpire: TaskDef = {
  run: async (payload) => {
    const offerId = payload?.offerId
    if (typeof offerId !== 'string' || !isUuid(offerId)) return

    const [meta] = await sql<{ order_id: string }[]>`
      SELECT order_id FROM offers WHERE id = ${offerId} LIMIT 1
    `
    if (!meta) return

    await sql.begin(async (tx) => {
      const order = await ordersRepo.findByIdForUpdate(tx, meta.order_id)
      if (!order) return

      const offer = await offersRepo.findForUpdate(tx, meta.order_id, offerId)
      if (offer?.status !== 'pending') return
      if (new Date(offer.expires_at).getTime() > Date.now()) return

      await offersRepo.markStatus(tx, offerId, 'expired')
      await ordersRepo.insertEvent(tx, {
        orderId: meta.order_id,
        type: ORDER_EVENT.offerExpired,
        data: { offerId, riderId: offer.rider_id, price: Number(offer.price) },
      })
    })
  },
}
