import { DEFAULT_PRICING, type PricingConfig } from './constants'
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
