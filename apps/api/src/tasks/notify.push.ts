import { logger } from '../lib/logger'
import type { TaskDef } from '../queue/types'

interface NotifyPushPayload {
  userId: string
  type: string
  orderId?: string
}

export const notifyPush: TaskDef = {
  async run(payload: NotifyPushPayload) {
    // Expo push integration arrives with the realtime module; logging keeps the queue exercised.
    logger.info('push.stub', {
      userId: payload?.userId,
      type: payload?.type,
      orderId: payload?.orderId,
    })
  },
}
