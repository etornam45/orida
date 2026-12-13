import { describe, expect, it } from 'bun:test'
import { ERROR_MESSAGES, proposedPriceError } from '@orida/shared'

describe('proposedPriceError', () => {
  it('asks for pickup and drop-off when the trip is incomplete', () => {
    expect(proposedPriceError(100, { min: 50, max: 200 }, false)).toBe(
      'Choose a pickup and drop-off to continue.',
    )
  })

  it('asks for a quote when the band is missing', () => {
    expect(proposedPriceError(100, null, true)).toBe('Get a price quote before placing the order.')
  })

  it('rejects prices outside the band with the shared API copy', () => {
    expect(proposedPriceError(40, { min: 50, max: 200 }, true)).toBe(
      ERROR_MESSAGES.ORDER_PRICE_OUT_OF_RANGE,
    )
    expect(proposedPriceError(250, { min: 50, max: 200 }, true)).toBe(
      ERROR_MESSAGES.ORDER_PRICE_OUT_OF_RANGE,
    )
    expect(proposedPriceError(null, { min: 50, max: 200 }, true)).toBe(
      ERROR_MESSAGES.ORDER_PRICE_OUT_OF_RANGE,
    )
  })

  it('accepts an integer price inside the band', () => {
    expect(proposedPriceError(100, { min: 50, max: 200 }, true)).toBeNull()
    expect(proposedPriceError(50, { min: 50, max: 200 }, true)).toBeNull()
    expect(proposedPriceError(200, { min: 50, max: 200 }, true)).toBeNull()
  })
})
