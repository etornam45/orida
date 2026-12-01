import type { OfferBy, OfferStatus } from '@orida/shared'
import type { OrderDetail } from '../orders/orders.types'

export interface CreateOfferBody {
  price: number
  etaMinutes?: number
}

export interface CounterOfferBody {
  price: number
  etaMinutes?: number
}

export interface OfferRiderSummary {
  id: string
  fullName: string | null
  // Present only on the accepted offer, so the customer can call their rider.
  phone: string | null
  avatarUrl: string | null
  ratingAvg: number
  ratingCount: number
  completedCount: number
  vehicle: {
    plateNo: string
    makeModel: string | null
    color: string | null
    hasBox: boolean
  } | null
}

export interface Offer {
  id: string
  orderId: string
  riderId: string
  parentOfferId: string | null
  proposedBy: OfferBy
  round: number
  price: number
  etaMinutes: number | null
  status: OfferStatus
  expiresAt: string
  createdAt: string
  rider: OfferRiderSummary
}

export interface OfferAcceptance {
  order: OrderDetail
  offer: Offer
}
