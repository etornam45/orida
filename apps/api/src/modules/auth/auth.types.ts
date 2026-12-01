import type { RiderStatus, UserRole } from '@orida/shared'

export interface PublicUser {
  id: string
  phone: string
  fullName: string | null
  role: UserRole
  avatarUrl: string | null
  language: string
  signupChannel: string
  ratingAvg: string
  ratingCount: number
  isBlocked: boolean
  createdAt: string
}

export interface RiderSummary {
  status: RiderStatus
  isOnline: boolean
}

export interface MeUser extends PublicUser {
  rider: RiderSummary | null
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  refreshExpiresAt: string
}

export interface AuthResult {
  user: PublicUser
  tokens: AuthTokens
}

export interface VerifyOtpInput {
  phone: string
  code: string
  deviceId?: string
}

export interface RequestOtpResult {
  sent: boolean
  expiresAt: string
}
