import type {
  OrderChannel,
  OrderStatus,
  PackageSize,
  PickupAccuracy,
  UserRole,
} from '@orida/shared'
import type { QuotePointInput } from '../quotes/quotes.types'

export interface CreateOrderBody {
  pickup: QuotePointInput
  dropoff: QuotePointInput
  packageSize: PackageSize
  pickupContact?: string
  receiverName?: string
  receiverPhone: string
  packageNote?: string | null
  pickupAccuracy?: PickupAccuracy
  proposedPrice?: number
  channel?: OrderChannel
  autoAccept?: boolean
}

export interface OrderActor {
  id: string
  role: UserRole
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
  channel: OrderChannel
  autoAccept: boolean
  platformFee: number | null
  confirmedAt: string | null
  pickedUpAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
  updatedAt: string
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
  // This rider's own pending offer, which they can withdraw.
  pendingOfferId: string | null
  // The customer's counter to this rider's offer, waiting for the rider to answer.
  counter: { offerId: string; price: number; expiresAt: string } | null
}

export interface ListOrdersQuery {
  status?: OrderStatus
  scope?: 'sent' | 'jobs'
  before?: string
  limit?: number
}

export interface AvailableOrdersQuery {
  lat?: number
  lng?: number
  radiusM?: number
  limit?: number
}

export interface RiderProfileRow {
  userId: string
  status: 'pending' | 'approved' | 'suspended' | 'rejected'
  isOnline: boolean
  lastLat: number | null
  lastLng: number | null
}

export const ORDER_EVENT = {
  created: 'order.created',
  confirmed: 'order.confirmed',
  cancelled: 'order.cancelled',
  pickedUp: 'order.picked_up',
  delivered: 'order.delivered',
  completed: 'order.completed',
  expired: 'order.expired',
  deliveryCodeRotated: 'order.delivery_code_rotated',
  fixedPriceAccepted: 'order.fixed_price_accepted',
  priceRaised: 'order.price_raised',
  pickupPinSet: 'order.pickup_pin_set',
  riderCancelled: 'order.rider_cancelled',
  rated: 'order.rated',
  disputed: 'order.disputed',
  offerCreated: 'offer.created',
  offerCountered: 'offer.countered',
  offerAccepted: 'offer.accepted',
  offerRejected: 'offer.rejected',
  offerWithdrawn: 'offer.withdrawn',
  offerExpired: 'offer.expired',
} as const
