import { DEFAULT_PRICING, type PricingConfig } from './constants'
import { ERROR_MESSAGES } from './error-messages'
import { roundToHalfCedi } from './money'

export class PricingError extends Error {
  readonly code = 'INVALID_PRICING'
  constructor(message: string) {
    super(message)
    this.name = 'PricingError'
  }
}

export interface PriceBand {
  min: number
  max: number
  suggested: number
  currency: 'GHS'
  config: PricingConfig
}

function assertConfig(config: PricingConfig): void {
  for (const [key, value] of Object.entries(config)) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new PricingError(`Pricing ${key} must be a positive number`)
    }
  }
  if (config.minFactor > config.maxFactor) {
    throw new PricingError('Pricing minFactor must not exceed maxFactor')
  }
}

export function calculatePriceBand(
  distanceM: number,
  config: PricingConfig = DEFAULT_PRICING,
): PriceBand {
  if (!Number.isFinite(distanceM) || distanceM < 0) {
    throw new PricingError('Distance must be a non-negative number')
  }
  assertConfig(config)

  const raw = config.base + (config.perKm * distanceM) / 1000
  const min = Math.max(50, roundToHalfCedi(Math.round(raw * config.minFactor)))
  const max = Math.max(min, roundToHalfCedi(Math.round(raw * config.maxFactor)))
  const suggested = Math.max(min, Math.min(max, roundToHalfCedi(Math.round((min + max) / 2))))

  return { min, max, suggested, currency: 'GHS', config }
}

/** Client-side copy before createOrder / quoteTrip; API codes still map via errorText. */
export function proposedPriceError(
  proposed: number | null | undefined,
  band: { min: number; max: number } | null | undefined,
  hasTrip: boolean,
): string | null {
  if (!hasTrip) return 'Choose a pickup and drop-off to continue.'
  if (!band) return 'Get a price quote before placing the order.'
  if (
    proposed == null ||
    !Number.isSafeInteger(proposed) ||
    proposed < band.min ||
    proposed > band.max
  ) {
    return ERROR_MESSAGES.ORDER_PRICE_OUT_OF_RANGE
  }
  return null
}
