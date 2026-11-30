export const USER_ROLES = ['customer', 'rider', 'admin'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const RIDER_STATUSES = ['pending', 'approved', 'suspended', 'rejected'] as const
export type RiderStatus = (typeof RIDER_STATUSES)[number]

export const ORDER_STATUSES = [
  'searching',
  'confirmed',
  'in_transit',
  'delivered',
  'completed',
  'cancelled',
  'expired',
  'disputed',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const OFFER_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'countered',
  'expired',
  'withdrawn',
] as const
export type OfferStatus = (typeof OFFER_STATUSES)[number]

export const OFFER_PROPOSERS = ['rider', 'customer'] as const
export type OfferBy = (typeof OFFER_PROPOSERS)[number]

export const PAYMENT_STATUSES = [
  'initiated',
  'pending_approval',
  'succeeded',
  'failed',
  'expired',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const LEDGER_ENTRY_TYPES = [
  'topup',
  'cash_topup',
  'fee_accrual',
  'fee_reversal',
  'bonus',
  'penalty',
  'adjustment',
] as const
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number]

export const DOC_TYPES = [
  'ghana_card',
  'drivers_license',
  'bike_registration',
  'insurance',
  'selfie',
] as const
export type DocType = (typeof DOC_TYPES)[number]

export const PACKAGE_SIZES = ['small', 'medium', 'large'] as const
export type PackageSize = (typeof PACKAGE_SIZES)[number]

export const ORDER_CHANNELS = ['app', 'ussd', 'admin', 'business', 'api'] as const
export type OrderChannel = (typeof ORDER_CHANNELS)[number]

export const DISPATCH_MODES = ['broadcast', 'sequential'] as const
export type DispatchMode = (typeof DISPATCH_MODES)[number]

export const PAYERS = ['sender', 'receiver'] as const
export type Payer = (typeof PAYERS)[number]

export const PICKUP_ACCURACIES = ['exact', 'landmark', 'area'] as const
export type PickupAccuracy = (typeof PICKUP_ACCURACIES)[number]

export const ACCOUNT_STATUSES = ['active', 'restricted', 'blocked'] as const
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]

export const MOMO_NETWORKS = ['mtn', 'telecel', 'at'] as const
export type MomoNetwork = (typeof MOMO_NETWORKS)[number]

export const DISPUTE_STATUSES = ['open', 'resolved', 'rejected'] as const
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number]

export const PHOTO_KINDS = ['pickup', 'dropoff'] as const
export type PhotoKind = (typeof PHOTO_KINDS)[number]
