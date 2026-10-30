import {
  ACCOUNT_STATUSES,
  DOC_TYPES,
  LEDGER_ENTRY_TYPES,
  OFFER_PROPOSERS,
  OFFER_STATUSES,
  ORDER_CHANNELS,
  ORDER_STATUSES,
  PACKAGE_SIZES,
  PAYMENT_STATUSES,
  PICKUP_ACCURACIES,
  RIDER_STATUSES,
  USER_ROLES,
} from '@orida/shared'
import { pgEnum } from 'drizzle-orm/pg-core'

export const userRoleEnum = pgEnum('user_role', USER_ROLES)
export const riderStatusEnum = pgEnum('rider_status', RIDER_STATUSES)
export const orderStatusEnum = pgEnum('order_status', ORDER_STATUSES)
export const offerStatusEnum = pgEnum('offer_status', OFFER_STATUSES)
export const offerByEnum = pgEnum('offer_by', OFFER_PROPOSERS)
export const paymentStatusEnum = pgEnum('payment_status', PAYMENT_STATUSES)
export const ledgerEntryTypeEnum = pgEnum('ledger_entry_type', LEDGER_ENTRY_TYPES)
export const docTypeEnum = pgEnum('doc_type', DOC_TYPES)

export const packageSizeEnum = pgEnum('package_size', PACKAGE_SIZES)
export const orderChannelEnum = pgEnum('order_channel', ORDER_CHANNELS)
export const pickupAccuracyEnum = pgEnum('pickup_accuracy', PICKUP_ACCURACIES)
export const accountStatusEnum = pgEnum('account_status', ACCOUNT_STATUSES)
