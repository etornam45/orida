import { getSmsProvider } from '../lib/sms'
import type { TaskDef } from '../queue/types'

interface NotifySmsPayload {
  to: string
  message: string
  kind?: string
}

export const notifySms: TaskDef = {
  async run(payload: NotifySmsPayload) {
    if (!payload?.to || !payload?.message)
      throw new Error('notify.sms payload requires to and message')
    await getSmsProvider().send({
      to: payload.to,
      message: payload.message,
      kind: payload.kind ?? 'generic',
    })
  },
}
