import { describe, expect, it } from 'bun:test'
import { isGhanaPhone, maskPhone, normalizePhone, PhoneError } from '@orida/shared'

describe('normalizePhone', () => {
  it('normalizes common Ghana formats to E.164', () => {
    expect(normalizePhone('024 123 4567')).toBe('+233241234567')
    expect(normalizePhone('+233241234567')).toBe('+233241234567')
    expect(normalizePhone('233241234567')).toBe('+233241234567')
    expect(normalizePhone('0241234567')).toBe('+233241234567')
    expect(normalizePhone('0541234567')).toBe('+233541234567')
  })

  it('rejects invalid numbers', () => {
    expect(() => normalizePhone('')).toThrow(PhoneError)
    expect(() => normalizePhone('12345')).toThrow(PhoneError)
    expect(() => normalizePhone('+234241234567')).toThrow(PhoneError)
    expect(() => normalizePhone('024123456')).toThrow(PhoneError)
    expect(() => normalizePhone('abc')).toThrow(PhoneError)
  })

  it('validates and masks', () => {
    expect(isGhanaPhone('0241234567')).toBe(true)
    expect(isGhanaPhone('123')).toBe(false)
    expect(maskPhone('+233241234567')).toBe('+233****67')
  })
})
