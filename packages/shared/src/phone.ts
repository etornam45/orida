export class PhoneError extends Error {
  readonly code = 'INVALID_PHONE'
  constructor(message = 'Enter a valid Ghana phone number') {
    super(message)
    this.name = 'PhoneError'
  }
}

const GHANA_CC = '233'

/**
 * Normalizes a Ghanaian phone number to E.164 (`+233XXXXXXXXX`).
 * Accepts: +233XXXXXXXXX, 233XXXXXXXXX, 0XXXXXXXXX, and bare 9-digit numbers.
 */
export function normalizePhone(input: string): string {
  if (typeof input !== 'string') throw new PhoneError()
  const raw = input.trim().replace(/[\s().-]/g, '')
  if (!raw) throw new PhoneError()

  let digits = raw.startsWith('+') ? raw.slice(1) : raw
  if (!/^\d+$/.test(digits)) throw new PhoneError()

  if (digits.startsWith(GHANA_CC)) {
    digits = digits.slice(GHANA_CC.length)
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  if (digits.length !== 9 || !/^[235]\d{8}$/.test(digits)) throw new PhoneError()
  return `+${GHANA_CC}${digits}`
}

export function isGhanaPhone(input: string): boolean {
  try {
    normalizePhone(input)
    return true
  } catch {
    return false
  }
}

export function maskPhone(e164: string): string {
  if (e164.length < 6) return '***'
  return `${e164.slice(0, 4)}****${e164.slice(-2)}`
}
