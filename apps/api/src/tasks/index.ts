import type { TaskDef } from '../queue/types'
import { notifyPush } from './notify.push'
import { notifySms } from './notify.sms'
import { queueMaintenance } from './queue.maintenance'
import { riderStalePresence } from './rider.stale-presence'

export const TASKS: Record<string, TaskDef> = {
  'notify.sms': notifySms,
  'notify.push': notifyPush,
  'queue.maintenance': queueMaintenance,
  'rider.stale-presence': riderStalePresence,
}
