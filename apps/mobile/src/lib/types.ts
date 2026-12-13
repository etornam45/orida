import type { ApiSession } from '@orida/api-client'
import type {
  DocType,
  LedgerEntryType,
  MomoNetwork,
  OfferStatus,
  OrderStatus,
  PackageSize,
  PaymentStatus,
  PickupAccuracy,
  RiderStatus,
} from '@orida/shared'

export type SessionUser = ApiSession['user']

export interface RiderSummary {
  status: RiderStatus
  isOnline: boolean
}

export interface Me extends SessionUser {
  rider: RiderSummary | null
  momoNetwork: MomoNetwork | null
}

export interface OrderPoint {
  lat: number
  lng: number
  text: string
}

export interface OrderPrice {
  min: number
  max: number
  proposed: number
  agreed: number | null
  currency: 'GHS'
}

export interface OrderSummary {
  id: string
  shortCode: string
  status: OrderStatus
  pickupText: string
  dropoffText: string
  distanceM: number
  packageSize: PackageSize
  price: OrderPrice
  riderId: string | null
  searchExpiresAt: string
  createdAt: string
}

export interface OrderDetail extends OrderSummary {
  customerId: string
  pickup: OrderPoint
  dropoff: OrderPoint
  pickupContact: string
  receiverName: string
  receiverPhone: string
  packageNote: string | null
  pickupAccuracy: PickupAccuracy
  platformFee: number | null
}

export interface CreatedOrder extends OrderDetail {
  deliveryCode: string
}

export interface AvailableOrder {
  id: string
  pickup: OrderPoint
  dropoff: OrderPoint
  distanceM: number
  pickupDistanceM: number
  packageSize: PackageSize
  price: Omit<OrderPrice, 'agreed'>
  searchExpiresAt: string
  createdAt: string
  hasPendingOffer: boolean
  pendingOfferId: string | null
  counter: { offerId: string; price: number; expiresAt: string } | null
}

export interface Quote {
  distanceM: number
  price: { min: number; max: number; suggested: number; currency: 'GHS' }
  pickup: OrderPoint
  dropoff: OrderPoint
  packageSize: PackageSize
}

export interface Offer {
  id: string
  orderId: string
  riderId: string
  proposedBy: 'rider' | 'customer'
  price: number
  etaMinutes: number | null
  status: OfferStatus
  expiresAt: string
  rider: {
    id: string
    fullName: string | null
    phone?: string | null
    ratingAvg?: number
    ratingCount?: number
    vehicle?: { plateNo: string; makeModel: string | null; color: string | null } | null
  }
}

export interface SavedPlace {
  id: string
  label: string
  addressText: string
  landmark: string | null
  lat: number
  lng: number
  lastUsedAt: string
}

export interface PlaceSummary {
  id: string
  name: string
  area: string | null
  lat: number
  lng: number
  source?: 'catalog' | 'mapbox'
}

export interface WalletSnapshot {
  riderId: string
  balance: number
  creditLimit: number
  available: number
  status: 'active' | 'restricted' | 'blocked'
  minOnlineAvailable: number
}

export interface LedgerEntry {
  id: number
  type: LedgerEntryType
  amount: number
  balanceAfter: number
  note: string | null
  createdAt: string
}

export interface RiderDocument {
  id: string
  type: DocType
  storageKey: string
  verified: boolean
}

export interface Earnings {
  completedCount: number
  cashCollected: number
  platformFees: number
  todayCount: number
  weekCount: number
}

export interface TopupResult {
  topupId: string
  status: string
  reason?: string
}

export interface Topup {
  id: string
  amount: number
  status: PaymentStatus
  failureReason: string | null
}

export interface Presign {
  uploadUrl: string
  storageKey: string
  headers: Record<string, string>
}
