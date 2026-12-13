import {
  DUNNING_BLOCK_AFTER_DAYS,
  DUNNING_RESTRICT_AFTER_DAYS,
  KUMASI_CENTER,
  MAX_ACTIVE_ORDERS_PER_USER,
  MAX_NEGOTIATION_ROUNDS,
  MAX_ONLINE_AVAILABLE_FEE,
  MAX_PACKAGE_WEIGHT_KG,
  MAX_TOPUP_PESEWAS,
  MIN_TOPUP_PESEWAS,
  OFFER_TTL_MS,
  ORDER_SEARCH_TTL_MS,
  QUOTE_MAX_DISTANCE_M,
  QUOTE_MIN_DISTANCE_M,
  RIDER_REVERSAL_WEEKLY_CAP,
  SAVED_PLACES_MAX,
  SEARCH_WIDEN_DELAY_MS,
  SERVICE_AREA_RADIUS_M,
} from '@orida/shared'
import { z } from 'zod'
import { sql } from '../../db/client'

const topupSchema = z.object({
  min: z.number().int().positive(),
  max: z.number().int().positive(),
}).refine((value) => value.min <= value.max)

const walletSchema = z.object({
  minOnlineAvailable: z.number().int().nonnegative(),
  maxOnlineFee: z.number().int().positive(),
  restrictAfterDays: z.number().int().positive(),
  blockAfterDays: z.number().int().positive(),
  reversalWeeklyCap: z.number().int().nonnegative(),
}).refine((value) => value.restrictAfterDays <= value.blockAfterDays)

const serviceSchema = z.object({
  lat: z.number().gte(-90).lte(90),
  lng: z.number().gte(-180).lte(180),
  radiusM: z.number().int().positive(),
  quoteMinM: z.number().int().nonnegative(),
  quoteMaxM: z.number().int().positive(),
}).refine((value) => value.quoteMinM < value.quoteMaxM)

const offersSchema = z.object({
  ttlMs: z.number().int().positive(),
  maxRounds: z.number().int().positive(),
  searchTtlMs: z.number().int().positive(),
  widenDelayMs: z.number().int().positive(),
})

const limitsSchema = z.object({
  maxActiveOrders: z.number().int().positive(),
  savedPlacesMax: z.number().int().positive(),
  maxPackageWeightKg: z.number().positive(),
})

export const DEFAULT_TOPUP = { min: MIN_TOPUP_PESEWAS, max: MAX_TOPUP_PESEWAS }
export const DEFAULT_WALLET = {
  minOnlineAvailable: 400,
  maxOnlineFee: MAX_ONLINE_AVAILABLE_FEE,
  restrictAfterDays: DUNNING_RESTRICT_AFTER_DAYS,
  blockAfterDays: DUNNING_BLOCK_AFTER_DAYS,
  reversalWeeklyCap: RIDER_REVERSAL_WEEKLY_CAP,
}
export const DEFAULT_SERVICE = {
  lat: KUMASI_CENTER.lat,
  lng: KUMASI_CENTER.lng,
  radiusM: SERVICE_AREA_RADIUS_M,
  quoteMinM: QUOTE_MIN_DISTANCE_M,
  quoteMaxM: QUOTE_MAX_DISTANCE_M,
}
export const DEFAULT_OFFERS = {
  ttlMs: OFFER_TTL_MS,
  maxRounds: MAX_NEGOTIATION_ROUNDS,
  searchTtlMs: ORDER_SEARCH_TTL_MS,
  widenDelayMs: SEARCH_WIDEN_DELAY_MS,
}
export const DEFAULT_LIMITS = {
  maxActiveOrders: MAX_ACTIVE_ORDERS_PER_USER,
  savedPlacesMax: SAVED_PLACES_MAX,
  maxPackageWeightKg: MAX_PACKAGE_WEIGHT_KG,
}

async function readKey<T>(key: string, schema: z.ZodType<T>, fallback: T): Promise<T> {
  const [row] = await sql<{ value: unknown }[]>`
    SELECT value FROM app_config WHERE key = ${key} LIMIT 1
  `
  if (!row) return fallback
  const parsed = schema.safeParse(row.value)
  return parsed.success ? parsed.data : fallback
}

export function getTopupConfig() {
  return readKey('topup', topupSchema, DEFAULT_TOPUP)
}

export function getWalletConfig() {
  return readKey('wallet', walletSchema, DEFAULT_WALLET)
}

export function getServiceConfig() {
  return readKey('service', serviceSchema, DEFAULT_SERVICE)
}

export function getOffersConfig() {
  return readKey('offers', offersSchema, DEFAULT_OFFERS)
}

export function getLimitsConfig() {
  return readKey('limits', limitsSchema, DEFAULT_LIMITS)
}
