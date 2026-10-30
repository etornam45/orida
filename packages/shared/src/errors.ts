export const API_ERROR_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'VALIDATION_FAILED',
  'INVALID_PHONE',
  'INVALID_OTP',
  'OTP_EXPIRED',
  'OTP_TOO_MANY_ATTEMPTS',
  'OTP_RATE_LIMITED',
  'REFRESH_TOKEN_INVALID',
  'REFRESH_TOKEN_REUSED',
  'ORDER_ALREADY_CONFIRMED',
  'INSUFFICIENT_BALANCE',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  readonly details?: unknown

  constructor(code: ApiErrorCode, status: number, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }

  static unauthenticated(message = 'Authentication required') {
    return new ApiError('UNAUTHENTICATED', 401, message)
  }

  static forbidden(message = 'You do not have access to this resource') {
    return new ApiError('FORBIDDEN', 403, message)
  }

  static notFound(message = 'Resource not found') {
    return new ApiError('NOT_FOUND', 404, message)
  }

  static conflict(code: ApiErrorCode = 'CONFLICT', message = 'Conflicting request') {
    return new ApiError(code, 409, message)
  }

  static validation(message = 'Invalid request', details?: unknown) {
    return new ApiError('VALIDATION_FAILED', 422, message, details)
  }

  static rateLimited(message = 'Too many requests') {
    return new ApiError('RATE_LIMITED', 429, message)
  }
}
