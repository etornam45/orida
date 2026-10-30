import { describe, expect, it } from 'bun:test'
import {
  DEFAULT_FEE_TIERS,
  feeForDistance,
  formatGhs,
  ghsToPesewas,
  MoneyError,
  pesewasToGhs,
  roundToHalfCedi,
  sumPesewas,
} from '@orida/shared'

describe('money helpers', () => {
  it('converts between cedis and pesewas without float drift', () => {
    expect(ghsToPesewas(0.1 + 0.2)).toBe(30)
    expect(ghsToPesewas(25)).toBe(2500)
    expect(pesewasToGhs(2500)).toBe(25)
    expect(formatGhs(2500)).toBe('GHS 25.00')
    expect(sumPesewas([100, 250, 1])).toBe(351)
  })

  it('rejects invalid money values', () => {
    expect(() => ghsToPesewas(-1)).toThrow(MoneyError)
    expect(() => pesewasToGhs(1.5)).toThrow(MoneyError)
    expect(() => sumPesewas([1, Number.NaN])).toThrow(MoneyError)
  })

  it('rounds to the nearest half cedi', () => {
    expect(roundToHalfCedi(274)).toBe(250)
    expect(roundToHalfCedi(276)).toBe(300)
  })
})

describe('fee tiers', () => {
  it('picks the tier for the distance', () => {
    expect(feeForDistance(0)).toBe(200)
    expect(feeForDistance(3000)).toBe(200)
    expect(feeForDistance(3001)).toBe(300)
    expect(feeForDistance(8000)).toBe(300)
    expect(feeForDistance(8001)).toBe(400)
    expect(feeForDistance(50_000)).toBe(DEFAULT_FEE_TIERS[2]!.fee)
  })
})
