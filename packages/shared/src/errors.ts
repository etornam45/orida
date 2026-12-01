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
  'ORDER_NOT_FOUND',
  'ORDER_ALREADY_CONFIRMED',
  'ORDER_NOT_SEARCHING',
  'ORDER_STATUS_INVALID',
  'ORDER_CANCEL_NOT_ALLOWED',
  'ORDER_PRICE_OUT_OF_RANGE',
  'OFFER_NOT_FOUND',
  'OFFER_NOT_PENDING',
  'OFFER_REQUIRED',
  'OFFER_EXPIRED',
  'OFFER_ALREADY_PENDING',
  'OFFER_PRICE_OUT_OF_RANGE',
  'OFFER_ROUND_LIMIT_REACHED',
  'RIDER_NOT_APPROVED',
  'RIDER_ALREADY_APPLIED',
  'RIDER_NOT_ONLINE',
  'RIDER_BUSY',
  'WALLET_RESTRICTED',
  'WALLET_BLOCKED',
  'TOPUP_NOT_FOUND',
  'TOPUP_NOT_PENDING',
  'TOPUP_AMOUNT_INVALID',
  'PAYMENT_PROVIDER_ERROR',
  'WEBHOOK_SIGNATURE_INVALID',
  'WEBHOOK_EVENT_INVALID',
  'ORDER_ACTIVE_LIMIT_REACHED',
  'CUSTOMER_ORDER_ACTIVE',
  'ORDER_NOT_ASSIGNED',
  'ORDER_CANCEL_WINDOW_CLOSED',
  'CONTACT_NOT_AVAILABLE',
  'TRACKING_NOT_ALLOWED',
  'TRACKING_ACCURACY_INVALID',
  'RATING_NOT_ALLOWED',
  'RATING_ALREADY_EXISTS',
  'DISPUTE_NOT_FOUND',
  'DISPUTE_NOT_OPEN',
  'UPLOAD_INVALID',
  'GEO_PROVIDER_UNAVAILABLE',
  'JOB_NOT_FOUND',
  'IDEMPOTENCY_KEY_REQUIRED',
  'CONFIG_INVALID',
  'CREDIT_LIMIT_EXCEEDED',
  'REVERSAL_LIMIT_REACHED',
  'DELIVERY_CODE_INVALID',
  'DELIVERY_CODE_NOT_AVAILABLE',
  'PLACE_NOT_FOUND',
  'OUTSIDE_SERVICE_AREA',
  'QUOTE_DISTANCE_INVALID',
  'SAVED_PLACE_LIMIT_REACHED',
  'SAVED_PLACE_NOT_FOUND',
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
