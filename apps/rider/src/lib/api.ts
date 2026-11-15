import { createApi, type ApiSession } from '@orida/api-client'
import { Platform } from 'react-native'

const fallbackUrl = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000'

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? fallbackUrl).replace(/\/+$/, '')

export { createApi }
export type { ApiSession }

export function errorMessage(result: any, fallback = 'Something went wrong. Try again.'): string {
  const body = result?.error?.value ?? result?.error
  if (body && typeof body === 'object' && typeof body.message === 'string') return body.message
  if (typeof result?.error?.message === 'string') return result.error.message
  return fallback
}
