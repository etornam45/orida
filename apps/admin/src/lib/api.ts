const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '')

const STORAGE_KEY = 'orida.admin.session'

export interface AdminUser {
  id: string
  phone: string
  fullName: string | null
  role: 'customer' | 'rider' | 'admin'
}

export interface Session {
  user: AdminUser
  tokens: { accessToken: string; refreshToken: string; refreshExpiresAt: string }
}

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
  }
}

let session: Session | null = readSession()
let onExpired: (() => void) | null = null

function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function getSession(): Session | null {
  return session
}

export function setSession(next: Session | null): void {
  session = next
  if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  else sessionStorage.removeItem(STORAGE_KEY)
}

export function onSessionExpired(handler: () => void): void {
  onExpired = handler
}

async function parseError(response: Response): Promise<ApiRequestError> {
  let code = 'UNKNOWN'
  let message = `Request failed (${response.status})`
  try {
    const body = (await response.json()) as { code?: string; message?: string }
    if (body.code) code = body.code
    if (body.message) message = body.message
  } catch {
    // Non-JSON error body keeps the default message.
  }
  return new ApiRequestError(response.status, code, message)
}

let refreshing: Promise<boolean> | null = null

async function refresh(): Promise<boolean> {
  if (refreshing) return refreshing
  refreshing = (async () => {
    if (!session) return false
    try {
      const response = await fetch(`${API_URL}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.tokens.refreshToken }),
      })
      if (!response.ok) return false
      setSession((await response.json()) as Session)
      return true
    } catch {
      return false
    }
  })()
  try {
    return await refreshing
  } finally {
    refreshing = null
  }
}

async function send(path: string, init: RequestInit, auth: boolean): Promise<Response> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined) headers.set('content-type', 'application/json')
  if (auth && session) headers.set('authorization', `Bearer ${session.tokens.accessToken}`)
  return fetch(`${API_URL}/v1${path}`, { ...init, headers })
}

export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const auth = options.auth ?? true
  const init: RequestInit = {
    method: options.method ?? 'GET',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }

  let response = await send(path, init, auth)
  if (response.status === 401 && auth) {
    if (await refresh()) {
      response = await send(path, init, auth)
    } else {
      setSession(null)
      onExpired?.()
    }
  }

  if (!response.ok) throw await parseError(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const get = <T>(path: string) => request<T>(path)
export const post = <T>(path: string, body: unknown = {}) =>
  request<T>(path, { method: 'POST', body })
export const put = <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body })
export const patch = <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body })
export const del = <T>(path: string) => request<T>(path, { method: 'DELETE' })

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong'
}

// Auth

export function requestOtp(phone: string) {
  return request<{ sent: boolean; expiresAt: string }>('/auth/otp/request', {
    method: 'POST',
    body: { phone },
    auth: false,
  })
}

export async function verifyOtp(phone: string, code: string): Promise<Session> {
  const result = await request<Session>('/auth/otp/verify', {
    method: 'POST',
    body: { phone, code },
    auth: false,
  })
  if (result.user.role !== 'admin') {
    throw new ApiRequestError(403, 'FORBIDDEN', 'This account does not have admin access')
  }
  return result
}

export async function logout(): Promise<void> {
  const current = session
  setSession(null)
  if (!current) return
  try {
    await request('/auth/logout', {
      method: 'POST',
      body: { refreshToken: current.tokens.refreshToken },
      auth: false,
    })
  } catch {
    // The session is already cleared locally.
  }
}

// Admin resources. Rows are returned as stored, so keys are snake_case.

export interface Stats {
  orders: {
    searching: number
    confirmed: number
    in_transit: number
    delivered: number
    completed: number
    cancelled: number
    expired: number
    disputed: number
    today: number
  }
  riders: { online: number; pending: number }
  money: { wallet_balance: number; credit_limit: number; negative_wallets: number }
  jobs: { due: number; dead: number }
}

/** One calendar day of activity. Money is in pesewas. */
export interface SeriesRow {
  day: string
  created: number
  delivered: number
  cancelled: number
  gmv: number
  fees: number
  riders_approved: number
}

export interface ListPage<T> {
  rows: T[]
  total: number
}

export interface RiderRow {
  user_id: string
  full_name: string | null
  phone_e164: string
  status: string
  is_online: boolean
  rating_avg: string
  completed_count: number
  created_at: string
}

export interface RiderDocument {
  id: string
  type: string
  verified: boolean
  expires_on: string | null
  kind: 'image' | 'pdf'
  url: string
}

export interface RiderDetail extends RiderRow {
  cancel_count: number
  last_seen_at: string | null
  approved_at: string | null
  wallet_balance: string | number | null
  wallet_credit_limit: string | number | null
  wallet_status: string | null
  vehicle: {
    plate_no: string
    make_model: string | null
    color: string | null
    has_box: boolean
  } | null
  documents: RiderDocument[]
  orders: {
    id: string
    short_code: string
    status: string
    pickup_text: string
    dropoff_text: string
    created_at: string
  }[]
  ledger: {
    id: string
    type: string
    amount: string
    balance_after: string
    note: string | null
    created_at: string
  }[]
}

export interface UserRow {
  id: string
  full_name: string | null
  phone_e164: string
  role: 'customer' | 'rider' | 'admin'
  is_blocked: boolean
  rating_avg: string
  signup_channel: string
  created_at: string
  is_rider: boolean
}

export interface UserDetail extends UserRow {
  blocked_until: string | null
  blocked_reason: string | null
  strike_count: number
  rating_count: number
  language: string
  rider_status: string | null
  counts: { sent: number; delivered: number; cancelled: number }
  orders: {
    id: string
    short_code: string
    status: string
    pickup_text: string
    dropoff_text: string
    created_at: string
  }[]
}

export interface OrderRow {
  id: string
  short_code: string
  status: string
  channel: string
  pickup_text: string
  dropoff_text: string
  distance_m: number
  proposed_price: string
  agreed_price: string | null
  platform_fee: string | null
  customer_name: string | null
  customer_phone: string | null
  rider_name: string | null
  created_at: string
  confirmed_at: string | null
  delivered_at: string | null
}

export interface DisputeRow {
  id: string
  order_id: string
  short_code: string
  reason: string
  status: string
  resolution: string | null
  created_at: string
  resolved_at: string | null
}

export interface LedgerRow {
  id: string
  rider_id: string
  full_name: string | null
  type: string
  amount: string
  balance_after: string
  note: string | null
  created_at: string
}

export interface JobRow {
  id: string
  task: string
  attempts: number
  max_attempts: number
  last_error: string | null
  failed_at: string | null
  created_at: string
}

export interface ConfigRow {
  key: string
  value: unknown
  updated_at: string
}
