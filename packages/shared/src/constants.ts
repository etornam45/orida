export const OTP_CODE_LENGTH = 6
export const OTP_TTL_MS = 5 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_REQUEST_WINDOW_MS = 10 * 60 * 1000
export const OTP_REQUESTS_PER_WINDOW = 3
export const OTP_REQUESTS_PER_IP_PER_HOUR = 10

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const REFRESH_TOKEN_TTL_DAYS = 30

export const MAX_NEGOTIATION_ROUNDS = 2
export const OFFER_TTL_MS = 90 * 1000
export const ORDER_SEARCH_TTL_MS = 5 * 60 * 1000
export const SEARCH_WIDEN_DELAY_MS = 45 * 1000

export const MIN_TOPUP_PESEWAS = 500
export const MAX_TOPUP_PESEWAS = 20_000

export const MAX_ONLINE_AVAILABLE_FEE = 400
export const DUNNING_RESTRICT_AFTER_DAYS = 2
export const DUNNING_BLOCK_AFTER_DAYS = 7
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000

export const TOPUP_VERIFY_STEPS_MS = [30_000, 60_000, 120_000, 300_000] as const
export const TOPUP_EXPIRE_MS = 10 * 60 * 1000

export const ORDER_CANCEL_REVERSAL_WINDOW_MS = 2 * 60 * 1000
export const CUSTOMER_STRIKE_LIMIT = 3
export const CUSTOMER_STRIKE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
export const CUSTOMER_STRIKE_BLOCK_MS = 24 * 60 * 60 * 1000
export const MAX_ACTIVE_ORDERS_PER_USER = 1

export const RIDER_LOCATION_MAX_ACCURACY_M = 100
export const LOCATION_SAMPLE_INTERVAL_MS = 15_000
export const PROXIMITY_PROMPT_M = 150
export const RIDER_PRESENCE_PING_MS = 30_000
export const RIDER_STALE_PRESENCE_MS = 2 * 60 * 1000

export const RIDER_REVERSAL_WEEKLY_CAP = 3

export const GEO_DISTANCE_CACHE_MS = 10 * 60 * 1000
export const GEO_FALLBACK_DISTANCE_FACTOR = 1.3
export const GEO_DEFAULT_DAILY_CAP = 1_000

export const DATA_RETENTION_DAYS = 30

export const KUMASI_CENTER = { lat: 6.6885, lng: -1.6244 } as const
export const SERVICE_AREA_RADIUS_M = 30_000
export const QUOTE_MIN_DISTANCE_M = 50
export const QUOTE_MAX_DISTANCE_M = 30_000

export const PLACES_SEARCH_MIN_CHARS = 2
export const PLACES_SEARCH_DEFAULT_LIMIT = 10
export const PLACES_SEARCH_MAX_LIMIT = 20
export const PLACES_NEARBY_RADIUS_M = 2_000
export const PLACES_NEARBY_MAX_RADIUS_M = 20_000
export const PLACES_REVERSE_RADIUS_M = 150
export const PLACES_REVERSE_MAX_RADIUS_M = 500
export const MAPBOX_SEARCH_LIMIT = 5
export const MAPBOX_DEDUP_RADIUS_M = 50
export const MAPBOX_PERMANENT_MAX_DRIFT_M = 200

export const SAVED_PLACES_MAX = 20

// Heaviest package a rider can be asked to carry. Shown to customers when they price a trip.
export const MAX_PACKAGE_WEIGHT_KG = 20

export interface FeeTier {
  uptoM: number | null
  fee: number
}

export const DEFAULT_FEE_TIERS: readonly FeeTier[] = [
  { uptoM: 3_000, fee: 200 },
  { uptoM: 8_000, fee: 300 },
  { uptoM: 15_000, fee: 400 },
]

export function feeForDistance(
  distanceM: number,
  tiers: readonly FeeTier[] = DEFAULT_FEE_TIERS,
): number {
  const tier = tiers.find((t) => t.uptoM === null || distanceM <= t.uptoM)
  return tier?.fee ?? tiers[tiers.length - 1]!.fee
}

export interface PricingConfig {
  base: number
  perKm: number
  minFactor: number
  maxFactor: number
}

export const DEFAULT_PRICING: PricingConfig = {
  base: 300,
  perKm: 150,
  minFactor: 0.7,
  maxFactor: 1.6,
}
