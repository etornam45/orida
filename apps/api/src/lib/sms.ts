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

const REQUEST_TIMEOUT_MS = 15_000

// Gateways take Ghana numbers without the plus sign (233XXXXXXXXX) or in local form.
function international(to: string): string {
  return to.replace(/[^\d]/g, '')
}

function local(to: string): string {
  const digits = international(to)
  return digits.startsWith('233') ? `0${digits.slice(3)}` : digits
}

function requireConfig(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is required for SMS_PROVIDER=${env.SMS_PROVIDER}`)
  return value
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  provider: string,
): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const payload = (await response.json().catch(() => null)) as unknown
  if (!response.ok) {
    throw new Error(`${provider} SMS request failed with ${response.status}`)
  }
  return payload
}

export class ArkeselSmsProvider implements SmsProvider {
  async send(message: SmsMessage): Promise<void> {
    const apiKey = requireConfig('ARKESEL_API_KEY', env.ARKESEL_API_KEY)
    const payload = (await postJson(
      'https://sms.arkesel.com/api/v2/sms/send',
      { 'api-key': apiKey },
      {
        sender: env.SMS_SENDER_ID,
        message: message.message,
        recipients: [international(message.to)],
      },
      'Arkesel',
    )) as { status?: string; message?: string } | null
    if (payload?.status !== 'success') {
      throw new Error(`Arkesel rejected the SMS: ${payload?.message ?? 'unknown error'}`)
    }
  }
}

export class MnotifySmsProvider implements SmsProvider {
  async send(message: SmsMessage): Promise<void> {
    const apiKey = requireConfig('MNOTIFY_API_KEY', env.MNOTIFY_API_KEY)
    const payload = (await postJson(
      `https://api.mnotify.com/api/sms/quick?key=${encodeURIComponent(apiKey)}`,
      {},
      {
        recipient: [local(message.to)],
        sender: env.SMS_SENDER_ID,
        message: message.message,
        is_schedule: false,
        schedule_date: '',
      },
      'mNotify',
    )) as { status?: string; code?: string; message?: string } | null
    if (payload?.status !== 'success') {
      throw new Error(`mNotify rejected the SMS: ${payload?.message ?? payload?.code ?? 'unknown'}`)
    }
  }
}

export class HubtelSmsProvider implements SmsProvider {
  async send(message: SmsMessage): Promise<void> {
    const clientId = requireConfig(
      'HUBTEL_SMS_CLIENT_ID or HUBTEL_CLIENT_ID',
      env.HUBTEL_SMS_CLIENT_ID ?? env.HUBTEL_CLIENT_ID,
    )
    const clientSecret = requireConfig(
      'HUBTEL_SMS_CLIENT_SECRET or HUBTEL_CLIENT_SECRET',
      env.HUBTEL_SMS_CLIENT_SECRET ?? env.HUBTEL_CLIENT_SECRET,
    )
    const payload = (await postJson(
      'https://smsc.hubtel.com/v1/messages/send',
      { authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}` },
      { From: env.SMS_SENDER_ID, To: international(message.to), Content: message.message },
      'Hubtel',
    )) as { status?: number; statusDescription?: string } | null
    // Hubtel answers 0 when the message is accepted for delivery.
    if (payload?.status !== 0) {
      throw new Error(`Hubtel rejected the SMS: ${payload?.statusDescription ?? 'unknown error'}`)
    }
  }
}

let provider: SmsProvider | null = null

export function getSmsProvider(): SmsProvider {
  if (!provider) {
    switch (env.SMS_PROVIDER) {
      case 'arkesel':
        provider = new ArkeselSmsProvider()
        break
      case 'mnotify':
        provider = new MnotifySmsProvider()
        break
      case 'hubtel':
        provider = new HubtelSmsProvider()
        break
      default:
        provider = new DevSmsProvider()
    }
  }
  return provider
}

export function clearDevSmsOutbox(): void {
  devSmsOutbox.length = 0
}
