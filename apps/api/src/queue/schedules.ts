import type { Schedule } from './scheduler'

export const SCHEDULES: Schedule[] = [
  { task: 'rider.stale-presence', cron: '* * * * *' },
  { task: 'queue.maintenance', cron: '* * * * *' },
  { task: 'rider.dunning-status', cron: '0 * * * *' },
  { task: 'rider.dunning-remind', cron: '0 18 * * *' },
  { task: 'ledger.reconcile', cron: '0 2 * * *', catchUp: true },
  { task: 'data.retention', cron: '0 3 * * *' },
  { task: 'reports.daily', cron: '0 7 * * *' },
  { task: 'rider.credit-review', cron: '0 4 * * 1' },
  { task: 'places.learn', cron: '0 3 * * 0' },
]
