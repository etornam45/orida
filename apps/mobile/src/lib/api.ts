import { type ApiSession, createApi } from '@orida/api-client'
import {
  type DocType,
  getErrorMessage,
  type MomoNetwork,
  type OrderStatus,
  type PackageSize,
  type PickupAccuracy,
} from '@orida/shared'
import { Platform } from 'react-native'
import { useSession } from './session'
import type {
  AvailableOrder,
  CreatedOrder,
  Earnings,
  LedgerEntry,
  Me,
  Offer,
  OrderDetail,
  OrderSummary,
  PlaceSummary,
  Presign,
  Quote,
  RiderDocument,
  RiderSummary,
  SavedPlace,
  Topup,
  TopupResult,
  WalletSnapshot,
} from './types'

// Override with EXPO_PUBLIC_API_URL (for example your LAN IP when testing on a phone).
// The Android emulator cannot reach the host machine at localhost; it uses 10.0.2.2.
// Release builds require an https:// URL so a store binary never calls a LAN host.
const DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost'

function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim()
  if (__DEV__) {
    return configured || `http://${DEV_HOST}:3000`
  }
  if (!configured) {
    throw new Error('Set EXPO_PUBLIC_API_URL to your HTTPS API before building a release.')
  }
  if (!configured.startsWith('https://')) {
    throw new Error('EXPO_PUBLIC_API_URL must be an https:// URL in release builds.')
  }
  return configured
}

export const API_URL = resolveApiUrl()

export class ApiCallError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiCallError'
  }
}

export const api = createApi(API_URL, {
  getSession: () => useSession.getState().session,
  setSession: (session) => {
    useSession.getState().setSession(session)
  },
  onSessionExpired: () => {
    useSession.getState().setSession(null)
  },
})

interface TreatyError {
  status: unknown
  value: unknown
}

interface TreatyResult<T> {
  data: T | null
  error: TreatyError | null
}

function messageOf(value: unknown): { message: string; code: string; details?: unknown } {
  if (!value || typeof value !== 'object') {
    return { message: 'Request failed', code: 'REQUEST_FAILED' }
  }
  const body = value as { message?: unknown; code?: unknown; details?: unknown }
  return {
    message: typeof body.message === 'string' ? body.message : 'Request failed',
    code: typeof body.code === 'string' ? body.code : 'REQUEST_FAILED',
    details: body.details,
  }
}

export function unwrap<T>(result: TreatyResult<T>): T {
  if (result.error) {
    const parsed = messageOf(result.error.value)
    const status = typeof result.error.status === 'number' ? result.error.status : 500
    throw new ApiCallError(parsed.message, parsed.code, status, parsed.details)
  }
  if (result.data == null) throw new ApiCallError('Empty response', 'EMPTY', 500)
  return result.data
}

function unwrapEmpty(result: TreatyResult<unknown>): void {
  if (result.error) unwrap(result)
}

function retryAfterSeconds(details: unknown): number | null {
  if (!details || typeof details !== 'object' || !('retryAfterSeconds' in details)) return null
  const value = (details as { retryAfterSeconds: unknown }).retryAfterSeconds
  return typeof value === 'number' && value > 0 ? value : null
}

export function rateLimitSeconds(error: unknown): number | null {
  if (!(error instanceof ApiCallError) || error.code !== 'OTP_RATE_LIMITED') return null
  return retryAfterSeconds(error.details)
}

/** `m:ss` for a live countdown. */
export function formatRetry(seconds: number): string {
  const remaining = Math.max(0, Math.ceil(seconds))
  const minutes = Math.floor(remaining / 60)
  const secs = remaining % 60
  return `${minutes}:${secs.toString().padStart(2, '0')}`
}

function otpWait(seconds: number): string {
  const remaining = Math.max(1, Math.ceil(seconds))
  if (remaining < 60) {
    return `You can request another code in ${remaining} ${remaining === 1 ? 'second' : 'seconds'}.`
  }
  const minutes = Math.ceil(remaining / 60)
  return `You can request another code in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`
}

export function errorText(error: unknown): string {
  if (error instanceof ApiCallError) {
    if (error.code === 'OTP_RATE_LIMITED') {
      const seconds = retryAfterSeconds(error.details)
      if (seconds != null) return otpWait(seconds)
    }
    return getErrorMessage(error.code, error.message)
  }
  if (error instanceof Error) return error.message
  return 'Request failed'
}

export async function requestOtp(phone: string): Promise<void> {
  unwrap(await api.client.v1.auth.otp.request.post({ phone }))
}

export async function verifyOtp(
  phone: string,
  code: string,
  deviceId?: string,
): Promise<ApiSession> {
  return unwrap(await api.client.v1.auth.otp.verify.post({ phone, code, deviceId }))
}

export async function setPushToken(pushToken: string | null): Promise<void> {
  unwrap(await api.client.v1.me['push-token'].put({ pushToken }))
}

export async function logout(): Promise<void> {
  // Stop alerts for this account on this phone. Failing to do so must not block signing out.
  await setPushToken(null).catch(() => undefined)
  const token = useSession.getState().session?.tokens.refreshToken
  if (token) {
    unwrapEmpty(await api.client.v1.auth.logout.post({ refreshToken: token }))
  }
  useSession.getState().setSession(null)
}

export async function fetchMe(): Promise<Me> {
  const user = unwrap(await api.client.v1.me.get()) as Me & { rider?: RiderSummary | null }
  return {
    ...user,
    rider: user.rider ?? null,
    momoNetwork: user.momoNetwork ?? null,
  }
}

export async function updateMe(body: {
  fullName?: string | null
  language?: 'en' | 'tw'
  momoNetwork?: MomoNetwork | null
}): Promise<void> {
  unwrap(await api.client.v1.me.patch(body))
}

export async function deleteAccount(): Promise<void> {
  unwrapEmpty(await api.client.v1.me.delete())
  useSession.getState().setSession(null)
}

type OrderQuery = {
  status?: OrderStatus
  before?: string
  limit?: number
}

export async function listOrders(input: {
  scope: 'sent' | 'jobs'
  status?: OrderStatus
  limit?: number
}): Promise<OrderSummary[]> {
  const query = { scope: input.scope, status: input.status, limit: input.limit }
  const result = await api.client.v1.me.orders.get({ query: query as OrderQuery })
  return unwrap(result) as OrderSummary[]
}

export async function getOrder(id: string): Promise<OrderDetail> {
  return unwrap(await api.client.v1.orders({ id }).get()) as OrderDetail
}

export async function createOrder(body: {
  pickup: { lat: number; lng: number; text: string; source?: 'mapbox' }
  dropoff: { lat: number; lng: number; text: string; source?: 'mapbox' }
  packageSize: PackageSize
  receiverPhone: string
  packageNote?: string | null
  pickupAccuracy: PickupAccuracy
  proposedPrice: number
}): Promise<CreatedOrder> {
  return unwrap(await api.client.v1.orders.post(body)) as CreatedOrder
}

// Issues a fresh delivery code. Only possible before pickup; the old code stops working.
export async function rotateDeliveryCode(id: string): Promise<string> {
  const result = unwrap(await api.client.v1.orders({ id })['delivery-code'].post()) as {
    deliveryCode: string
  }
  return result.deliveryCode
}

export async function raisePrice(id: string, price: number): Promise<OrderDetail> {
  return unwrap(await api.client.v1.orders({ id })['raise-price'].post({ price })) as OrderDetail
}

export async function openDispute(id: string, reason: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id }).dispute.post({ reason }))
}

// The rider marks where the package really is when the customer's pickup was approximate.
export async function setPickupPin(id: string, lat: number, lng: number): Promise<OrderDetail> {
  return unwrap(await api.client.v1.orders({ id })['pickup-pin'].put({ lat, lng })) as OrderDetail
}

export async function cancelOrder(id: string, reason?: string | null): Promise<void> {
  unwrap(await api.client.v1.orders({ id }).cancel.post({ reason: reason ?? null }))
}

// Rider gives up a job they accepted. The platform fee is not refunded.
export async function riderCancelOrder(id: string, reason: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id })['rider-cancel'].post({ reason }))
}

export async function rateOrder(id: string, stars: number, comment: string | null): Promise<void> {
  unwrap(await api.client.v1.orders({ id }).rating.post({ stars, comment }))
}

export async function completeOrder(id: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id }).complete.post())
}

export async function quoteTrip(body: {
  pickup: { lat: number; lng: number; text?: string }
  dropoff: { lat: number; lng: number; text?: string }
  packageSize: PackageSize
}): Promise<Quote> {
  return unwrap(await api.client.v1.quotes.post(body)) as Quote
}

export async function listOffers(orderId: string): Promise<Offer[]> {
  return unwrap(await api.client.v1.orders({ id: orderId }).offers.get()) as Offer[]
}

export async function acceptOffer(orderId: string, offerId: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).offers({ offerId }).accept.post())
}

export async function rejectOffer(orderId: string, offerId: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).offers({ offerId }).reject.post())
}

export async function withdrawOffer(orderId: string, offerId: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).offers({ offerId }).withdraw.post())
}

export async function counterOffer(orderId: string, offerId: string, price: number): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).offers({ offerId }).counter.post({ price }))
}

export async function createOffer(
  orderId: string,
  body: { price: number; etaMinutes: number },
): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).offers.post(body))
}

export async function acceptFixed(orderId: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).accept.post())
}

export async function markPickup(orderId: string, photoKey: string): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).pickup.post({ photoKey }))
}

export async function markDelivered(
  orderId: string,
  deliveryCode: string,
  photoKey: string,
): Promise<void> {
  unwrap(await api.client.v1.orders({ id: orderId }).deliver.post({ deliveryCode, photoKey }))
}

export async function listRequests(lat?: number, lng?: number): Promise<AvailableOrder[]> {
  const query = lat === undefined || lng === undefined ? {} : { lat, lng }
  return unwrap(await api.client.v1.rider.requests.get({ query })) as AvailableOrder[]
}

export async function setPresence(body: {
  online: boolean
  lat?: number
  lng?: number
}): Promise<{ online: boolean }> {
  return unwrap(await api.client.v1.rider.presence.put(body)) as { online: boolean }
}

export async function applyRider(body: {
  fullName: string
  vehicle: { plateNo: string; makeModel?: string | null; color?: string | null; hasBox?: boolean }
}): Promise<void> {
  unwrap(await api.client.v1.rider.apply.post(body))
}

export async function listDocuments(): Promise<RiderDocument[]> {
  return unwrap(await api.client.v1.rider.documents.get()) as RiderDocument[]
}

export async function addDocument(body: { type: DocType; storageKey: string }): Promise<void> {
  unwrap(await api.client.v1.rider.documents.post(body))
}

export async function fetchEarnings(): Promise<Earnings> {
  return unwrap(await api.client.v1.rider.earnings.get()) as Earnings
}

export async function fetchWallet(): Promise<WalletSnapshot> {
  return unwrap(await api.client.v1.rider.wallet.get()) as WalletSnapshot
}

export async function fetchLedger(): Promise<LedgerEntry[]> {
  const result = unwrap(await api.client.v1.rider.wallet.ledger.get({ query: { limit: 30 } })) as {
    entries: LedgerEntry[]
  }
  return result.entries
}

export async function createTopup(body: {
  amount: number
  network: MomoNetwork
  momoNumber: string
  idempotencyKey: string
}): Promise<TopupResult> {
  const result = await api.client.v1.rider.wallet.topups.post(
    { amount: body.amount, network: body.network, momoNumber: body.momoNumber },
    { headers: { 'idempotency-key': body.idempotencyKey } },
  )
  return unwrap(result) as TopupResult
}

export async function fetchTopup(id: string): Promise<Topup> {
  return unwrap(await api.client.v1.rider.wallet.topups({ id }).get()) as Topup
}

export async function listSavedPlaces(): Promise<SavedPlace[]> {
  return unwrap(await api.client.v1.me['saved-places'].get()) as SavedPlace[]
}

export async function createSavedPlace(body: {
  label: string
  lat: number
  lng: number
  addressText: string
  landmark?: string | null
  source?: 'mapbox'
}): Promise<SavedPlace> {
  return unwrap(await api.client.v1.me['saved-places'].post(body)) as SavedPlace
}

export async function updateSavedPlace(
  id: string,
  body: { label?: string; addressText?: string; landmark?: string | null },
): Promise<SavedPlace> {
  return unwrap(await api.client.v1.me['saved-places']({ id }).patch(body)) as SavedPlace
}

export async function deleteSavedPlace(id: string): Promise<void> {
  unwrapEmpty(await api.client.v1.me['saved-places']({ id }).delete())
}

export async function touchSavedPlace(id: string): Promise<void> {
  unwrapEmpty(await api.client.v1.me['saved-places']({ id }).use.post())
}

export async function searchPlaces(q: string, lat?: number, lng?: number): Promise<PlaceSummary[]> {
  const query = lat === undefined || lng === undefined ? { q } : { q, lat, lng }
  return unwrap(await api.client.v1.places.search.get({ query })) as PlaceSummary[]
}

export async function searchMapboxPlaces(
  q: string,
  lat?: number,
  lng?: number,
): Promise<PlaceSummary[]> {
  const query = lat === undefined || lng === undefined ? { q } : { q, lat, lng }
  return unwrap(await api.client.v1.places.geocode.get({ query })) as PlaceSummary[]
}

export async function reversePlace(lat: number, lng: number): Promise<string | null> {
  const result = unwrap(await api.client.v1.places.reverse.get({ query: { lat, lng } })) as {
    place: { name: string } | null
  }
  return result.place?.name ?? null
}

export async function presign(
  kind: 'pickup' | 'dropoff' | 'document',
  contentType: string,
): Promise<Presign> {
  const post = api.client.v1.uploads.presign.post as unknown as (body: {
    kind: 'pickup' | 'dropoff' | 'document'
    contentType: string
  }) => Promise<TreatyResult<Presign>>
  return unwrap(await post({ kind, contentType }))
}

// The API signs upload URLs for its own storage address, which in development is localhost.
// A phone or Android emulator cannot reach the computer's localhost, so swap in the host the
// app already uses to reach the API.
function reachableUploadUrl(url: string): string {
  const apiHost = /^https?:\/\/([^/:]+)/.exec(API_URL)?.[1]
  if (!apiHost) return url
  return url.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/])/, `$1${apiHost}`)
}

export async function uploadImage(
  kind: 'pickup' | 'dropoff' | 'document',
  uri: string,
  contentType: string,
): Promise<string> {
  const signed = await presign(kind, contentType)
  const file = await fetch(uri)
  const body = await file.blob()
  const response = await fetch(reachableUploadUrl(signed.uploadUrl), {
    method: 'PUT',
    headers: signed.headers,
    body,
  })
  if (!response.ok) throw new ApiCallError('Upload failed', 'UPLOAD_FAILED', response.status)
  return signed.storageKey
}
