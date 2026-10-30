export interface TaskDefault {
  priority?: number
  maxAttempts?: number
  timeoutMs?: number
  backoffSec?: number
}

export const TASK_DEFAULTS: Record<string, TaskDefault> = {
  'notify.sms': { priority: 0, maxAttempts: 3, timeoutMs: 20_000, backoffSec: 5 },
  'notify.push': { priority: 0, maxAttempts: 5, timeoutMs: 20_000, backoffSec: 5 },
  'queue.maintenance': { priority: -10, maxAttempts: 1, timeoutMs: 60_000, backoffSec: 30 },
  'rider.stale-presence': { priority: -10, maxAttempts: 1, timeoutMs: 60_000, backoffSec: 30 },
  'order.expire': { priority: 0, maxAttempts: 3, timeoutMs: 20_000, backoffSec: 5 },
  'order.widen-search': { priority: 0, maxAttempts: 3, timeoutMs: 20_000, backoffSec: 5 },
  'offer.expire': { priority: 0, maxAttempts: 3, timeoutMs: 20_000, backoffSec: 5 },
  'topup.verify': { priority: 5, maxAttempts: 2, timeoutMs: 20_000, backoffSec: 10 },
  'ledger.reconcile': { priority: -10, maxAttempts: 1, timeoutMs: 300_000, backoffSec: 60 },
  'data.retention': { priority: -10, maxAttempts: 1, timeoutMs: 300_000, backoffSec: 60 },
  'reports.daily': { priority: -10, maxAttempts: 1, timeoutMs: 120_000, backoffSec: 60 },
  'rider.credit-review': { priority: -10, maxAttempts: 1, timeoutMs: 120_000, backoffSec: 60 },
  'rider.dunning-status': { priority: -5, maxAttempts: 1, timeoutMs: 120_000, backoffSec: 60 },
  'rider.dunning-remind': { priority: -5, maxAttempts: 1, timeoutMs: 120_000, backoffSec: 60 },
  'places.learn': { priority: -10, maxAttempts: 1, timeoutMs: 300_000, backoffSec: 60 },
}
