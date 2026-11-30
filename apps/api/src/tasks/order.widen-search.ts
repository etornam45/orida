import { REALTIME_EVENTS } from '@orida/shared'
import { isUuid } from '../lib/ids'
import * as repo from '../modules/orders/orders.repo'
import { publishRiderFeed } from '../modules/realtime/publish'
import type { TaskDef } from '../queue/types'

export const orderWidenSearch: TaskDef = {
  async run(payload) {
    const orderId = payload?.orderId
    if (typeof orderId !== 'string' || !isUuid(orderId)) return

    const order = await repo.findById(orderId)
    if (!order) return
    if (order.status !== 'searching') return
    if (new Date(order.search_expires_at).getTime() <= Date.now()) return

    await publishRiderFeed(REALTIME_EVENTS.requestNew, {
      orderId: order.id,
      pickup: {
        lat: Number(order.pickup_lat),
        lng: Number(order.pickup_lng),
        text: order.pickup_text,
      },
      dropoff: {
        lat: Number(order.dropoff_lat),
        lng: Number(order.dropoff_lng),
        text: order.dropoff_text,
      },
      distanceM: order.distance_m,
      packageSize: order.package_size,
      price: {
        min: Number(order.min_price),
        max: Number(order.max_price),
        proposed: Number(order.proposed_price),
        currency: 'GHS',
      },
      searchExpiresAt: new Date(order.search_expires_at).toISOString(),
      createdAt: new Date(order.created_at).toISOString(),
      widened: true,
    })
  },
}
