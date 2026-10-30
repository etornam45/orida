import { randomInt } from 'node:crypto'
import { OTP_CODE_LENGTH } from '@orida/shared'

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
