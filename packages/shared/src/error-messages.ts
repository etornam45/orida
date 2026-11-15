import type { ApiErrorCode } from './errors'

export const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  UNAUTHENTICATED: 'Please sign in to continue.',
  FORBIDDEN: "You don't have permission to perform this action.",
  NOT_FOUND: 'The requested resource was not found.',
  VALIDATION_FAILED: 'Please check your information and try again.',
  INVALID_PHONE: 'Please enter a valid Ghana phone number (+233 or 02/05).',
  INVALID_OTP: 'Invalid verification code. Please check and try again.',
  OTP_EXPIRED: 'Verification code has expired. Please request a new one.',
  OTP_TOO_MANY_ATTEMPTS: 'Too many incorrect attempts. Please request a new code.',
  OTP_RATE_LIMITED: 'Please wait a moment before requesting another code.',
  REFRESH_TOKEN_INVALID: 'Your session has expired. Please sign in again.',
  REFRESH_TOKEN_REUSED: 'Session expired due to security check. Please sign in again.',
  ORDER_NOT_FOUND: 'Order not found.',
  ORDER_ALREADY_CONFIRMED: 'This order has already been confirmed with another rider.',
  ORDER_NOT_SEARCHING: 'This order is no longer looking for riders.',
  ORDER_STATUS_INVALID: 'Action cannot be performed at the current order stage.',
  ORDER_CANCEL_NOT_ALLOWED: 'Order cannot be cancelled at this stage.',
  ORDER_PRICE_OUT_OF_RANGE: 'Proposed price is outside the acceptable range.',
  OFFER_NOT_FOUND: 'Offer not found or no longer available.',
  OFFER_NOT_PENDING: 'Offer is no longer active.',
  OFFER_EXPIRED: 'Offer has expired.',
  OFFER_ALREADY_PENDING: 'You already have an active offer on this order.',
  OFFER_PRICE_OUT_OF_RANGE: 'Offered price is outside the allowed bracket.',
  OFFER_ROUND_LIMIT_REACHED: 'Negotiation round limit reached for this offer.',
  RIDER_NOT_APPROVED: 'Your rider account is pending review or not active.',
  DELIVERY_CODE_INVALID: 'Incorrect delivery code. Ask receiver for the 6-digit code.',
  DELIVERY_CODE_NOT_AVAILABLE: 'Delivery code is not ready yet.',
  PLACE_NOT_FOUND: 'Location could not be found.',
  OUTSIDE_SERVICE_AREA: 'Selected location is outside our Greater Kumasi service area.',
  QUOTE_DISTANCE_INVALID: 'Distance is too short or too long for delivery.',
  SAVED_PLACE_LIMIT_REACHED: 'Maximum number of saved places reached.',
  SAVED_PLACE_NOT_FOUND: 'Saved place not found.',
  INSUFFICIENT_BALANCE: 'Insufficient wallet balance. Please top up to continue.',
  CONFLICT: 'Another action was completed first. Please refresh.',
  RATE_LIMITED: 'Too many requests. Please slow down and try again shortly.',
  INTERNAL_ERROR: 'Something went wrong on our end. Please try again.',
}

export function getErrorMessage(code?: string | null, fallback = 'Something went wrong. Try again.'): string {
  if (!code) return fallback
  return (ERROR_MESSAGES as Record<string, string>)[code] ?? fallback
}
