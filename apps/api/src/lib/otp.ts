import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomInt,
} from 'node:crypto'
import { OTP_CODE_LENGTH } from '@orida/shared'
import { env } from '../config/env'

const OTP_ALPHABET = '0123456789'

export function generateOtpCode(length = OTP_CODE_LENGTH): string {
  let code = ''
  for (let i = 0; i < length; i += 1) {
    code += OTP_ALPHABET[randomInt(0, OTP_ALPHABET.length)]
  }
  return code
}

export async function hashOtp(code: string): Promise<string> {
  return Bun.password.hash(code, { algorithm: 'argon2id', memoryCost: 19_456, timeCost: 2 })
}

export async function verifyOtp(code: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(code, hash)
  } catch {
    return false
  }
}

function otpEncKey(): Buffer {
  return createHash('sha256').update(`orida-otp:${env.JWT_SECRET}`).digest()
}

/** Seal OTP digits for later SMS reuse. Format: base64url(iv || tag || ciphertext). */
export function sealOtp(code: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', otpEncKey(), iv)
  const encrypted = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, encrypted]).toString('base64url')
}

/** Open a sealed OTP. Returns null when the payload is missing or invalid. */
export function openOtp(sealed: string | null | undefined): string | null {
  if (!sealed) return null
  try {
    const buf = Buffer.from(sealed, 'base64url')
    if (buf.length < 28) return null
    const iv = buf.subarray(0, 12)
    const tag = buf.subarray(12, 28)
    const data = buf.subarray(28)
    const decipher = createDecipheriv('aes-256-gcm', otpEncKey(), iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
