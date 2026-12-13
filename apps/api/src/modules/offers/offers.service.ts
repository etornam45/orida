import {
  ApiError,
  feeForDistance,
  type OfferBy,
  REALTIME_EVENTS,
} from '@orida/shared'
import { sql } from '../../db/client'
import { isUniqueViolation } from '../../lib/db-errors'
import { isUuid } from '../../lib/ids'
import { newId } from '../../lib/tokens'
import { cancelJob, enqueue } from '../../queue/enqueue'
import { getOffersConfig } from '../config/app-settings'
import * as ordersRepo from '../orders/orders.repo'
import { ORDER_EVENT, type OrderActor } from '../orders/orders.types'
import { getFeeTiers } from '../quotes/fee-config'
import { publishOrder, publishRiderFeed, publishUser } from '../realtime/publish'
import * as walletService from '../wallet/wallet.service'
import * as repo from './offers.repo'
import type { CounterOfferBody, CreateOfferBody, Offer, OfferAcceptance } from './offers.types'

function requireUuid(id: string, message: string): void {
  if (!isUuid(id)) throw new ApiError('OFFER_NOT_FOUND', 404, message)
}

function requireOrderUuid(id: string): void {
  if (!isUuid(id)) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
}

async function requireApprovedRider(userId: string): Promise<void> {
  const profile = await ordersRepo.findRiderProfile(userId)
  if (profile?.status !== 'approved') {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Your rider account is not approved')
  }
}

function requireOrderSearching(order: ordersRepo.OrderRow): void {
  if (order.status === 'confirmed') {
    throw ApiError.conflict('ORDER_ALREADY_CONFIRMED', 'This order has already been confirmed')
  }
  if (order.status !== 'searching' || new Date(order.search_expires_at).getTime() <= Date.now()) {
    throw new ApiError('ORDER_NOT_SEARCHING', 409, 'This order is no longer accepting offers', {
      status: order.status,
    })
  }
}

function requireOfferPending(offer: repo.OfferBaseRow): void {
  if (offer.status !== 'pending') {
    throw new ApiError('OFFER_NOT_PENDING', 409, 'This offer is no longer pending', {
      status: offer.status,
    })
  }
  if (new Date(offer.expires_at).getTime() <= Date.now()) {
    throw new ApiError('OFFER_EXPIRED', 409, 'This offer has expired')
  }
}

function requireRecipient(
  order: ordersRepo.OrderRow,
  offer: repo.OfferBaseRow,
  actor: OrderActor,
): void {
  const recipientId = offer.proposed_by === 'rider' ? order.customer_id : offer.rider_id
  if (actor.id !== recipientId) {
    throw ApiError.forbidden('Only the offer recipient can perform this action')
  }
}

function requireProposer(
  order: ordersRepo.OrderRow,
  offer: repo.OfferBaseRow,
  actor: OrderActor,
): void {
  const proposerId = offer.proposed_by === 'rider' ? offer.rider_id : order.customer_id
  if (actor.id !== proposerId) {
    throw ApiError.forbidden('Only the offer proposer can withdraw it')
  }
}

function requirePrice(order: ordersRepo.OrderRow, price: number): void {
  const min = Number(order.min_price)
  const max = Number(order.max_price)
  if (!Number.isSafeInteger(price) || price < min || price > max) {
    throw new ApiError(
      'OFFER_PRICE_OUT_OF_RANGE',
      422,
      `price must be an integer between ${min} and ${max}`,
      { min, max },
    )
  }
}

function requireEta(etaMinutes: number | undefined): number {
  if (
    etaMinutes === undefined ||
    !Number.isSafeInteger(etaMinutes) ||
    etaMinutes < 1 ||
    etaMinutes > 180
  ) {
    throw ApiError.validation('etaMinutes must be an integer between 1 and 180')
  }
  return etaMinutes
}

async function loadOffer(offerId: string): Promise<Offer> {
  const offer = await repo.findByIdWithRider(offerId)
  if (!offer) throw new ApiError('OFFER_NOT_FOUND', 404, 'Offer not found')
  return offer
}

export async function createOffer(
  actor: OrderActor,
  orderId: string,
  body: CreateOfferBody,
): Promise<Offer> {
  requireOrderUuid(orderId)
  await requireApprovedRider(actor.id)
  await walletService.assertCanGoOnline(actor.id)

  const offerId = newId()
  const timing = await getOffersConfig()
  const expiresAt = new Date(Date.now() + timing.ttlMs)
  const etaMinutes = requireEta(body.etaMinutes)
  let customerId = ''

  try {
    await sql.begin(async (tx) => {
      const order = await ordersRepo.findByIdForUpdate(tx, orderId)
      if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
      customerId = order.customer_id
      requireOrderSearching(order)
      requirePrice(order, body.price)
      if (order.customer_id === actor.id) {
        throw ApiError.forbidden('You cannot offer on your own order')
      }

      if (await repo.hasPendingForRider(orderId, actor.id)) {
        throw new ApiError('OFFER_ALREADY_PENDING', 409, 'You already have a pending offer')
      }

      await repo.insertOffer(tx, {
        id: offerId,
        orderId,
        riderId: actor.id,
        parentOfferId: null,
        proposedBy: 'rider',
        round: 1,
        price: body.price,
        etaMinutes,
        expiresAt,
      })

      await ordersRepo.insertEvent(tx, {
        orderId,
        actorId: actor.id,
        type: ORDER_EVENT.offerCreated,
        data: { offerId, price: body.price, etaMinutes },
      })

      await enqueue(
        tx,
        'offer.expire',
        { offerId },
        { key: `offer-expire:${offerId}`, delayMs: timing.ttlMs },
      )
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError('OFFER_ALREADY_PENDING', 409, 'You already have a pending offer')
    }
    throw error
  }

  const offer = await loadOffer(offerId)
  await publishUser(customerId, REALTIME_EVENTS.offerNew, offer, orderId)
  await publishOrder(orderId, REALTIME_EVENTS.offerNew, offer, orderId)
  await enqueue(sql, 'notify.push', { userId: customerId, type: 'offer.new', orderId })
  return offer
}

export async function listOffers(actor: OrderActor, orderId: string): Promise<Offer[]> {
  requireOrderUuid(orderId)
  const order = await ordersRepo.findById(orderId)
  if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')

  if (actor.id === order.customer_id) return repo.listForOrder(orderId)

  const own = await repo.listForOrder(orderId, actor.id)
  if (own.length > 0 || order.rider_id === actor.id) return own
  throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
}

export async function acceptOffer(
  actor: OrderActor,
  orderId: string,
  offerId: string,
): Promise<OfferAcceptance> {
  requireOrderUuid(orderId)
  requireUuid(offerId, 'Offer not found')

  let feeEntry: Awaited<ReturnType<typeof walletService.accrueFee>>['entry'] | null = null
  let riderId = ''
  const tiers = await getFeeTiers()

  const orderRow = await sql.begin(async (tx) => {
    const order = await ordersRepo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')

    const offer = await repo.findForUpdate(tx, orderId, offerId)
    if (!offer) throw new ApiError('OFFER_NOT_FOUND', 404, 'Offer not found')

    if (order.customer_id === offer.rider_id) {
      throw ApiError.forbidden('You cannot accept your own order')
    }
    requireRecipient(order, offer, actor)
    if (offer.proposed_by === 'customer') await requireApprovedRider(actor.id)
    requireOrderSearching(order)
    requireOfferPending(offer)

    const platformFee = feeForDistance(Number(order.distance_m), tiers)
    const accrual = await walletService.accrueFee(tx, {
      riderId: offer.rider_id,
      orderId,
      fee: platformFee,
      note: `Commission for order ${orderId}`,
    })

    await ordersRepo.markConfirmed(tx, {
      orderId,
      riderId: offer.rider_id,
      agreedPrice: Number(offer.price),
      platformFee,
    })
    await repo.markStatus(tx, offerId, 'accepted')

    feeEntry = accrual.entry
    riderId = offer.rider_id

    const rejectedOfferIds = await repo.closePendingForOrder(tx, orderId, 'rejected', offerId)

    await ordersRepo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.offerAccepted,
      data: {
        offerId,
        riderId: offer.rider_id,
        price: Number(offer.price),
        etaMinutes: offer.eta_minutes,
      },
    })

    await cancelJob(tx, `order-expire:${orderId}`)
    await cancelJob(tx, `order-widen:${orderId}`)
    await cancelJob(tx, `offer-expire:${offerId}`)
    for (const rejectedId of rejectedOfferIds) {
      await cancelJob(tx, `offer-expire:${rejectedId}`)
    }

    const updated = await ordersRepo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  if (feeEntry) await walletService.publishWallet(riderId, feeEntry)

  const detail = ordersRepo.toOrderDetail(orderRow)
  const offer = await loadOffer(offerId)

  await publishOrder(orderId, REALTIME_EVENTS.orderConfirmed, detail, orderId)
  await publishUser(orderRow.customer_id, REALTIME_EVENTS.orderConfirmed, detail, orderId)
  await publishUser(riderId, REALTIME_EVENTS.orderConfirmed, detail, orderId)
  await publishRiderFeed(REALTIME_EVENTS.requestClosed, { orderId }, orderId)
  // The customer already knows when they accepted; tell them when the rider took their price.
  if (actor.id !== orderRow.customer_id) {
    await enqueue(sql, 'notify.push', {
      userId: orderRow.customer_id,
      type: 'order.confirmed',
      orderId,
    })
  }

  return { order: detail, offer }
}

export async function rejectOffer(
  actor: OrderActor,
  orderId: string,
  offerId: string,
): Promise<Offer> {
  requireOrderUuid(orderId)
  requireUuid(offerId, 'Offer not found')

  await sql.begin(async (tx) => {
    const order = await ordersRepo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')

    const offer = await repo.findForUpdate(tx, orderId, offerId)
    if (!offer) throw new ApiError('OFFER_NOT_FOUND', 404, 'Offer not found')

    requireRecipient(order, offer, actor)
    requireOfferPending(offer)

    await repo.markStatus(tx, offerId, 'rejected')
    await ordersRepo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.offerRejected,
      data: { offerId, proposedBy: offer.proposed_by },
    })
    await cancelJob(tx, `offer-expire:${offerId}`)
  })

  return loadOffer(offerId)
}

export async function counterOffer(
  actor: OrderActor,
  orderId: string,
  offerId: string,
  body: CounterOfferBody,
): Promise<Offer> {
  requireOrderUuid(orderId)
  requireUuid(offerId, 'Offer not found')

  const newOfferId = newId()
  const timing = await getOffersConfig()
  const expiresAt = new Date(Date.now() + timing.ttlMs)
  let customerId = ''
  let riderId = ''

  await sql.begin(async (tx) => {
    const order = await ordersRepo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    customerId = order.customer_id

    const parent = await repo.findForUpdate(tx, orderId, offerId)
    if (!parent) throw new ApiError('OFFER_NOT_FOUND', 404, 'Offer not found')

    riderId = parent.rider_id
    requireRecipient(order, parent, actor)
    requireOrderSearching(order)
    requireOfferPending(parent)
    requirePrice(order, body.price)

    if (parent.round >= timing.maxRounds) {
      throw new ApiError(
        'OFFER_ROUND_LIMIT_REACHED',
        409,
        'The negotiation round limit has been reached',
        { rounds: timing.maxRounds },
      )
    }

    const proposedBy: OfferBy = parent.proposed_by === 'rider' ? 'customer' : 'rider'
    if (proposedBy === 'rider') {
      if (order.customer_id === parent.rider_id) {
        throw ApiError.forbidden('You cannot offer on your own order')
      }
      await requireApprovedRider(actor.id)
      await walletService.assertCanGoOnline(actor.id)
    }
    const etaMinutes = proposedBy === 'rider' ? requireEta(body.etaMinutes) : null

    await repo.markStatus(tx, offerId, 'countered')
    await repo.insertOffer(tx, {
      id: newOfferId,
      orderId,
      riderId: parent.rider_id,
      parentOfferId: parent.id,
      proposedBy,
      round: parent.round + 1,
      price: body.price,
      etaMinutes,
      expiresAt,
    })

    await ordersRepo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.offerCountered,
      data: {
        parentOfferId: parent.id,
        offerId: newOfferId,
        proposedBy,
        price: body.price,
        etaMinutes,
      },
    })

    await cancelJob(tx, `offer-expire:${parent.id}`)
    await enqueue(
      tx,
      'offer.expire',
      { offerId: newOfferId },
      { key: `offer-expire:${newOfferId}`, delayMs: timing.ttlMs },
    )
  })

  const offer = await loadOffer(newOfferId)
  // Both sides refresh: the other party sees the counter, the sender sees theirs land.
  await publishUser(customerId, REALTIME_EVENTS.offerCountered, offer, orderId)
  await publishUser(riderId, REALTIME_EVENTS.offerCountered, offer, orderId)
  await publishOrder(orderId, REALTIME_EVENTS.offerCountered, offer, orderId)
  if (offer.proposedBy === 'customer') {
    await enqueue(sql, 'notify.push', {
      userId: riderId,
      type: 'offer.countered',
      orderId,
    })
  }
  return offer
}

export async function withdrawOffer(
  actor: OrderActor,
  orderId: string,
  offerId: string,
): Promise<Offer> {
  requireOrderUuid(orderId)
  requireUuid(offerId, 'Offer not found')

  await sql.begin(async (tx) => {
    const order = await ordersRepo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')

    const offer = await repo.findForUpdate(tx, orderId, offerId)
    if (!offer) throw new ApiError('OFFER_NOT_FOUND', 404, 'Offer not found')

    requireProposer(order, offer, actor)
    requireOfferPending(offer)

    await repo.markStatus(tx, offerId, 'withdrawn')
    await ordersRepo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.offerWithdrawn,
      data: { offerId, proposedBy: offer.proposed_by },
    })
    await cancelJob(tx, `offer-expire:${offerId}`)
  })

  return loadOffer(offerId)
}
