import type { TaskDef } from '../queue/types'
import { dataRetention } from './data.retention'
import { ledgerReconcile } from './ledger.reconcile'
import { notifyPush } from './notify.push'
import { notifySms } from './notify.sms'
import { offerExpire } from './offer.expire'
import { orderExpire } from './order.expire'
import { orderWidenSearch } from './order.widen-search'
import { placesLearn } from './places.learn'
import { queueMaintenance } from './queue.maintenance'
import { reportsDaily } from './reports.daily'
import { riderCreditReview } from './rider.credit-review'
import { riderDunningRemind } from './rider.dunning-remind'
import { riderDunningStatus } from './rider.dunning-status'
import { riderStalePresence } from './rider.stale-presence'
import { topupVerify } from './topup.verify'

export const TASKS: Record<string, TaskDef> = {
  'notify.sms': notifySms,
  'notify.push': notifyPush,
  'queue.maintenance': queueMaintenance,
  'rider.stale-presence': riderStalePresence,
  'order.expire': orderExpire,
  'order.widen-search': orderWidenSearch,
  'offer.expire': offerExpire,
  'topup.verify': topupVerify,
  'rider.dunning-status': riderDunningStatus,
  'rider.dunning-remind': riderDunningRemind,
  'ledger.reconcile': ledgerReconcile,
  'data.retention': dataRetention,
  'reports.daily': reportsDaily,
  'rider.credit-review': riderCreditReview,
  'places.learn': placesLearn,
}
