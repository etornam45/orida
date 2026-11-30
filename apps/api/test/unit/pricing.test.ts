import { describe, expect, it } from 'bun:test'
import { calculatePriceBand, DEFAULT_PRICING, PricingError } from '@orida/shared'

describe('price bands', () => {
  it('calculates the expected band for a distance', () => {
    const band = calculatePriceBand(4_200)
    expect(band.min).toBe(650)
    expect(band.max).toBe(1_500)
    expect(band.suggested).toBe(1_100)
    expect(band.currency).toBe('GHS')
    expect(band.config).toEqual(DEFAULT_PRICING)
  })

  it('handles zero and long distances with sane ordering', () => {
    const zero = calculatePriceBand(0)
    expect(zero.min).toBe(200)
    expect(zero.max).toBe(500)
    expect(zero.suggested).toBeGreaterThanOrEqual(zero.min)
    expect(zero.suggested).toBeLessThanOrEqual(zero.max)

    const long = calculatePriceBand(30_000)
    expect(long.min).toBeLessThan(long.max)
    expect(long.suggested).toBeGreaterThanOrEqual(long.min)
  })

  it('honours custom pricing configs', () => {
    const band = calculatePriceBand(2_000, {
      base: 400,
      perKm: 200,
      minFactor: 0.5,
      maxFactor: 2,
    })
    expect(band.min).toBe(400)
    expect(band.max).toBe(1_600)
  })

  it('rejects invalid distances and configs', () => {
    expect(() => calculatePriceBand(-1)).toThrow(PricingError)
    expect(() => calculatePriceBand(Number.NaN)).toThrow(PricingError)
    expect(() =>
      calculatePriceBand(1_000, { base: 0, perKm: 100, minFactor: 0.7, maxFactor: 1.6 }),
    ).toThrow(PricingError)
    expect(() =>
      calculatePriceBand(1_000, { base: 300, perKm: 100, minFactor: 2, maxFactor: 1 }),
    ).toThrow(PricingError)
  })
})
