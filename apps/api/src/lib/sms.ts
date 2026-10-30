import { env } from '../config/env'
import { logger } from './logger'

export interface SmsMessage {
  to: string
  message: string
  kind: string
}

export interface SmsProvider {
  send(message: SmsMessage): Promise<void>
}

export const devSmsOutbox: SmsMessage[] = []

export class DevSmsProvider implements SmsProvider {
  async send(message: SmsMessage): Promise<void> {
    devSmsOutbox.push(message)
    logger.info('sms.dev', { to: message.to, kind: message.kind, message: message.message })
  }
}

class UnconfiguredSmsProvider implements SmsProvider {
  async send(message: SmsMessage): Promise<void> {
    throw new Error(
      `SMS provider "${env.SMS_PROVIDER}" is not implemented yet (tried ${message.kind})`,
    )
  }
}

let provider: SmsProvider | null = null

export function getSmsProvider(): SmsProvider {
  if (!provider) {
    provider = env.SMS_PROVIDER === 'dev' ? new DevSmsProvider() : new UnconfiguredSmsProvider()
  }
  return provider
}

export function clearDevSmsOutbox(): void {
  devSmsOutbox.length = 0
}
