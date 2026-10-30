import { describe, expect, it } from 'bun:test'
import { generateOtpCode } from '../../src/lib/otp'
import { generateOpaqueToken, hashToken } from '../../src/lib/tokens'

describe('token helpers', () => {
  it('generates unique opaque tokens and stable hashes', () => {
    const a = generateOpaqueToken()
    const b = generateOpaqueToken()
    expect(a).not.toBe(b)
    expect(a.length).toBeGreaterThanOrEqual(40)
    expect(hashToken(a)).toBe(hashToken(a))
    expect(hashToken(a)).not.toBe(hashToken(b))
    expect(hashToken(a)).toHaveLength(64)
  })
})

describe('otp codes', () => {
  it('generates six digit codes', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generateOtpCode()).toMatch(/^\d{6}$/)
    }
  })
})
