import {
  ApiError,
  assertLatLng,
  feeForDistance,
  GeoError,
  normalizePhone,
  ORDER_CANCEL_REVERSAL_WINDOW_MS,
  type OrderStatus,
  PhoneError,
  REALTIME_EVENTS,
} from '@orida/shared'
import { sql } from '../../db/client'
import { isUniqueViolation } from '../../lib/db-errors'
import { isUuid } from '../../lib/ids'
import { permanentGeocode } from '../../lib/mapbox-geocode'
import { generateOtpCode, hashOtp, verifyOtp } from '../../lib/otp'
import { newId } from '../../lib/tokens'
import { cancelJob, enqueue } from '../../queue/enqueue'
import { getLimitsConfig, getOffersConfig, getWalletConfig } from '../config/app-settings'
import * as offersRepo from '../offers/offers.repo'
import { getFeeTiers } from '../quotes/fee-config'
import { createQuote } from '../quotes/quotes.service'
import type { QuotePointInput } from '../quotes/quotes.types'
import { publishOrder, publishRiderFeed, publishUser } from '../realtime/publish'
import * as walletService from '../wallet/wallet.service'
import { generateOrderShortCode } from './orders.code'
import * as repo from './orders.repo'
import {
  type AvailableOrder,
  type AvailableOrdersQuery,
  type CreatedOrder,
  type CreateOrderBody,
  type ListOrdersQuery,
  ORDER_EVENT,
  type OrderActor,
  type OrderDetail,
  type OrderSummary,
} from './orders.types'

const ORDER_LIST_DEFAULT_LIMIT = 20
const ORDER_LIST_MAX_LIMIT = 50
const RIDER_DISCOVERY_DEFAULT_RADIUS_M = 30_000
const RIDER_DISCOVERY_MAX_RADIUS_M = 30_000
const RIDER_DISCOVERY_DEFAULT_LIMIT = 20
const RIDER_DISCOVERY_MAX_LIMIT = 50

function requireUuid(id: string, message = 'Order not found'): void {
  if (!isUuid(id)) throw new ApiError('ORDER_NOT_FOUND', 404, message)
}

function requirePhone(input: string, field: string): string {
  try {
    return normalizePhone(input)
  } catch (error) {
    if (error instanceof PhoneError) {
      throw new ApiError('INVALID_PHONE', 422, `${field}: ${error.message}`)
    }
    throw error
  }
}

function parsePoint(
  lat: number | undefined,
  lng: number | undefined,
): { lat: number; lng: number } {
  if (lat === undefined || lng === undefined) {
    throw ApiError.validation('Both lat and lng are required')
  }
  try {
    return assertLatLng({ lat, lng })
  } catch (error) {
    if (error instanceof GeoError) throw ApiError.validation(error.message)
    throw error
  }
}

function clampLimit(limit: number | undefined, fallback: number, max: number): number {
  if (limit === undefined) return fallback
  return Math.min(max, Math.max(1, Math.trunc(limit)))
}

function parseBefore(before: string | undefined): Date | undefined {
  if (before === undefined) return undefined
  const parsed = new Date(before)
  if (Number.isNaN(parsed.getTime())) throw ApiError.validation('before must be a valid date')
  return parsed
}

function requireActorOrder(row: repo.OrderRow, actor: OrderActor): repo.OrderRow {
  if (row.customer_id !== actor.id && row.rider_id !== actor.id) {
    throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
  }
  return row
}

function requireStatus(row: repo.OrderRow, expected: OrderStatus, message: string): void {
  if (row.status !== expected) {
    throw new ApiError('ORDER_STATUS_INVALID', 409, message, {
      status: row.status,
      expected,
    })
  }
}

async function materializePoint(input: QuotePointInput): Promise<QuotePointInput> {
  if (input.source !== 'mapbox') return input
  const text = input.text?.trim()
  if (!text) throw ApiError.validation('Mapbox places need an address text')
  let expected: { lat: number; lng: number } | undefined
  if (input.lat !== undefined && input.lng !== undefined) {
    try {
      expected = assertLatLng({ lat: input.lat, lng: input.lng })
    } catch (error) {
      if (error instanceof GeoError) throw ApiError.validation(error.message)
      throw error
    }
  }
  const hit = await permanentGeocode({ q: text, expected })
  return { lat: hit.lat, lng: hit.lng, text: hit.name }
}

export async function createOrder(userId: string, body: CreateOrderBody): Promise<CreatedOrder> {
  if (await repo.isUserBlocked(userId)) {
    throw ApiError.forbidden('Your account is blocked. Contact Orida support.')
  }
  const blockedUntil = await repo.findBlockedUntil(userId)
  if (blockedUntil && blockedUntil.getTime() > Date.now()) {
    throw ApiError.forbidden('Your account is temporarily blocked from creating orders')
  }

  const [pickup, dropoff] = await Promise.all([
    materializePoint(body.pickup),
    materializePoint(body.dropoff),
  ])

  const quote = await createQuote({
    pickup,
    dropoff,
    packageSize: body.packageSize,
  })

  const proposedPrice = body.proposedPrice ?? quote.price.suggested
  if (
    !Number.isSafeInteger(proposedPrice) ||
    proposedPrice < quote.price.min ||
    proposedPrice > quote.price.max
  ) {
    throw new ApiError(
      'ORDER_PRICE_OUT_OF_RANGE',
      422,
      `proposedPrice must be an integer between ${quote.price.min} and ${quote.price.max}`,
      { min: quote.price.min, max: quote.price.max },
    )
  }

  const userPhone = await repo.findUserPhone(userId)
  const pickupContact = requirePhone(body.pickupContact ?? userPhone ?? '', 'pickupContact')
  const receiverPhone = requirePhone(body.receiverPhone, 'receiverPhone')
  const receiverName = body.receiverName?.trim() ?? ''

  const packageNote = body.packageNote?.trim() || null
  const pickupAccuracy = body.pickupAccuracy ?? 'exact'
  const deliveryCode = generateOtpCode()
  const deliveryOtpHash = await hashOtp(deliveryCode)
  const orderId = newId()
  const timing = await getOffersConfig()
  const limits = await getLimitsConfig()
  const searchExpiresAt = new Date(Date.now() + timing.searchTtlMs)

  let created: repo.OrderRow | null = null

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const shortCode = generateOrderShortCode()
    try {
      created = await sql.begin(async (tx) => {
        const activeJobs = await repo.countActiveForRider(tx, userId)
        if (activeJobs > 0) {
          throw new ApiError('RIDER_BUSY', 409, 'You already have an active delivery')
        }

        const activeCount = await repo.countActiveForCustomer(tx, userId)
        if (activeCount >= limits.maxActiveOrders) {
          throw new ApiError(
            'ORDER_ACTIVE_LIMIT_REACHED',
            409,
            'You already have an active order. Finish or cancel it first.',
            { limit: limits.maxActiveOrders },
          )
        }

        const row = await repo.insertOrder(tx, {
          id: orderId,
          shortCode,
          customerId: userId,
          pickup: quote.pickup,
          pickupContact,
          dropoff: quote.dropoff,
          receiverName,
          receiverPhone,
          packageSize: body.packageSize,
          packageNote,
          pickupAccuracy,
          distanceM: quote.distanceM,
          minPrice: quote.price.min,
          maxPrice: quote.price.max,
          proposedPrice,
          deliveryOtpHash,
          searchExpiresAt,
          channel: body.channel ?? 'app',
          autoAccept: body.autoAccept ?? false,
        })

        await repo.insertEvent(tx, {
          orderId: row.id,
          actorId: userId,
          type: ORDER_EVENT.created,
          data: {
            packageSize: body.packageSize,
            proposedPrice,
            priceBand: { min: quote.price.min, max: quote.price.max },
          },
        })

        await enqueue(
          tx,
          'order.expire',
          { orderId: row.id },
          {
            key: `order-expire:${row.id}`,
            delayMs: timing.searchTtlMs,
          },
        )

        await enqueue(
          tx,
          'order.widen-search',
          { orderId: row.id },
          {
            key: `order-widen:${row.id}`,
            delayMs: timing.widenDelayMs,
          },
        )

        return row
      })
      break
    } catch (error) {
      if (isUniqueViolation(error) && attempt < 2) continue
      if (isUniqueViolation(error)) {
        throw new ApiError('CONFLICT', 409, 'Could not allocate an order code. Try again.')
      }
      throw error
    }
  }

  if (!created) throw new ApiError('INTERNAL_ERROR', 500, 'Failed to create order')

  if (created.channel !== 'app') {
    await enqueue(sql, 'notify.sms', {
      to: created.pickup_contact,
      kind: 'order.created',
      message: `Your Orida order ${created.short_code} is searching for a rider. Delivery code: ${deliveryCode}`,
    })
  }

  await publishRiderFeed(REALTIME_EVENTS.requestNew, {
    orderId: created.id,
    pickup: {
      lat: Number(created.pickup_lat),
      lng: Number(created.pickup_lng),
      text: created.pickup_text,
    },
    dropoff: {
      lat: Number(created.dropoff_lat),
      lng: Number(created.dropoff_lng),
      text: created.dropoff_text,
    },
    distanceM: created.distance_m,
    packageSize: created.package_size,
    price: {
      min: Number(created.min_price),
      max: Number(created.max_price),
      proposed: Number(created.proposed_price),
      currency: 'GHS',
    },
    searchExpiresAt: new Date(created.search_expires_at).toISOString(),
    createdAt: new Date(created.created_at).toISOString(),
  })

  return { ...repo.toOrderDetail(created), deliveryCode }
}

export async function getOrder(actor: OrderActor, orderId: string): Promise<OrderDetail> {
  requireUuid(orderId)
  const row = await repo.findById(orderId)
  if (!row) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
  return repo.toOrderDetail(requireActorOrder(row, actor))
}

export async function listMyOrders(
  actor: OrderActor,
  query: ListOrdersQuery,
): Promise<OrderSummary[]> {
  const limit = clampLimit(query.limit, ORDER_LIST_DEFAULT_LIMIT, ORDER_LIST_MAX_LIMIT)
  const before = parseBefore(query.before)
  const filter = { status: query.status, before, limit }
  const rows =
    (query.scope ?? 'sent') === 'jobs'
      ? await repo.listForRider(actor.id, filter)
      : await repo.listForCustomer(actor.id, filter)
  return rows.map(repo.toOrderSummary)
}

export async function cancelOrder(
  actor: OrderActor,
  orderId: string,
  reason: string | null,
): Promise<OrderDetail> {
  requireUuid(orderId)

  const outcome = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.customer_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    if (order.status !== 'searching' && order.status !== 'confirmed') {
      throw new ApiError('ORDER_CANCEL_NOT_ALLOWED', 409, 'This order can no longer be cancelled', {
        status: order.status,
      })
    }

    const pendingOfferIds = await offersRepo.closePendingForOrder(tx, orderId, 'rejected')
    const cancelReason = reason?.trim() || null
    let strike = false
    let reversal: Awaited<ReturnType<typeof walletService.reverseFee>> = null

    if (order.status === 'confirmed' && order.rider_id) {
      const confirmedAt = order.confirmed_at ? new Date(order.confirmed_at) : new Date()
      const withinWindow = Date.now() - confirmedAt.getTime() <= ORDER_CANCEL_REVERSAL_WINDOW_MS
      const pingsSinceConfirm = await repo.countLocationPingsSince(orderId, confirmedAt)
      const canReverse = withinWindow || pingsSinceConfirm === 0
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      const reversals = await walletService.countReversalsSince(order.rider_id, weekAgo)
      const wallet = await getWalletConfig()

      if (canReverse && reversals < wallet.reversalWeeklyCap) {
        reversal = await walletService.reverseFee(tx, {
          orderId,
          note: 'Customer cancelled before pickup',
          createdBy: actor.id,
        })
      } else {
        strike = true
      }
    }

    await repo.markCancelled(tx, {
      orderId,
      cancelledBy: actor.id,
      reason: cancelReason,
    })

    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.cancelled,
      data: { reason: cancelReason, closedOffers: pendingOfferIds.length, strike },
    })

    if (strike) {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      const strikes = await repo.countCustomerStrikesSince(actor.id, since)
      if (strikes >= 3)
        await repo.blockUserUntil(tx, actor.id, new Date(Date.now() + 24 * 60 * 60 * 1000))
    }

    await cancelJob(tx, `order-expire:${orderId}`)
    await cancelJob(tx, `order-widen:${orderId}`)
    for (const offerId of pendingOfferIds) {
      await cancelJob(tx, `offer-expire:${offerId}`)
    }

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return { order: updated, reversal }
  })

  if (outcome.reversal && outcome.order.rider_id) {
    await walletService.publishWallet(outcome.order.rider_id, outcome.reversal)
  }

  const detail = repo.toOrderDetail(outcome.order)
  await publishOrder(orderId, REALTIME_EVENTS.orderStatus, detail, orderId)
  await publishUser(outcome.order.customer_id, REALTIME_EVENTS.orderStatus, detail, orderId)
  if (outcome.order.rider_id) {
    await publishUser(outcome.order.rider_id, REALTIME_EVENTS.orderStatus, detail, orderId)
    await enqueue(sql, 'notify.push', {
      userId: outcome.order.rider_id,
      type: 'order.cancelled',
      orderId,
      body: 'The customer cancelled this delivery.',
    })
  }

  return detail
}

/**
 * Cancels an order on behalf of support. Unlike a customer cancel, it works while the order is
 * in transit, never strikes the customer, and always gives the rider's platform fee back.
 */
export async function adminCancelOrder(
  actor: OrderActor,
  orderId: string,
  reason: string,
): Promise<OrderDetail> {
  requireUuid(orderId)

  const cancelReason = reason.trim()
  if (cancelReason.length < 3) throw ApiError.validation('Give a reason for cancelling')

  const outcome = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    if (!['searching', 'confirmed', 'in_transit'].includes(order.status)) {
      throw new ApiError('ORDER_CANCEL_NOT_ALLOWED', 409, 'This order can no longer be cancelled', {
        status: order.status,
      })
    }

    const pendingOfferIds = await offersRepo.closePendingForOrder(tx, orderId, 'rejected')
    const reversal = order.rider_id
      ? await walletService.reverseFee(tx, {
          orderId,
          note: 'Cancelled by support',
          createdBy: actor.id,
        })
      : null

    await repo.markCancelled(tx, { orderId, cancelledBy: actor.id, reason: cancelReason })
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.cancelled,
      data: {
        reason: cancelReason,
        byAdmin: true,
        closedOffers: pendingOfferIds.length,
        feeReversed: reversal !== null,
      },
    })

    await cancelJob(tx, `order-expire:${orderId}`)
    await cancelJob(tx, `order-widen:${orderId}`)
    for (const offerId of pendingOfferIds) await cancelJob(tx, `offer-expire:${offerId}`)

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return { order: updated, reversal }
  })

  if (outcome.reversal && outcome.order.rider_id) {
    await walletService.publishWallet(outcome.order.rider_id, outcome.reversal)
  }

  const detail = repo.toOrderDetail(outcome.order)
  await publishOrder(orderId, REALTIME_EVENTS.orderStatus, detail, orderId)
  await publishUser(outcome.order.customer_id, REALTIME_EVENTS.orderStatus, detail, orderId)
  if (outcome.order.rider_id) {
    await publishUser(outcome.order.rider_id, REALTIME_EVENTS.orderStatus, detail, orderId)
    await enqueue(sql, 'notify.push', {
      userId: outcome.order.rider_id,
      type: 'order.cancelled',
      orderId,
      body: 'Support cancelled this delivery.',
    })
  }
  return detail
}

export async function rotateDeliveryCode(
  actor: OrderActor,
  orderId: string,
): Promise<{ deliveryCode: string }> {
  requireUuid(orderId)

  const deliveryCode = generateOtpCode()
  const deliveryOtpHash = await hashOtp(deliveryCode)

  await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.customer_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    if (order.status !== 'searching' && order.status !== 'confirmed') {
      throw new ApiError(
        'DELIVERY_CODE_NOT_AVAILABLE',
        409,
        'The delivery code can only be changed before pickup',
        { status: order.status },
      )
    }

    await repo.setDeliveryOtpHash(tx, orderId, deliveryOtpHash)
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.deliveryCodeRotated,
    })
  })

  return { deliveryCode }
}

export async function markPickedUp(
  actor: OrderActor,
  orderId: string,
  photoKey?: string | null,
): Promise<OrderDetail> {
  requireUuid(orderId)

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.rider_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    requireStatus(order, 'confirmed', 'Only confirmed orders can be picked up')

    await repo.markPickedUp(tx, orderId)
    if (photoKey) {
      await repo.insertPhoto(tx, {
        orderId,
        kind: 'pickup',
        storageKey: photoKey,
        takenBy: actor.id,
      })
    }
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.pickedUp,
      data: photoKey ? { photoKey } : undefined,
    })

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  const detail = repo.toOrderDetail(row)
  await announceProgress(row, detail, 'Your package was picked up and is on its way.')
  return detail
}

// Tells both sides over the socket and pushes the customer, who may have the app closed.
async function announceProgress(
  row: repo.OrderRow,
  detail: OrderDetail,
  customerMessage: string,
): Promise<void> {
  await publishOrder(row.id, REALTIME_EVENTS.orderStatus, detail, row.id)
  await publishUser(row.customer_id, REALTIME_EVENTS.orderStatus, detail, row.id)
  if (row.rider_id) await publishUser(row.rider_id, REALTIME_EVENTS.orderStatus, detail, row.id)
  await enqueue(sql, 'notify.push', {
    userId: row.customer_id,
    type: 'order.status',
    orderId: row.id,
    body: customerMessage,
  })
}

export async function markDelivered(
  actor: OrderActor,
  orderId: string,
  deliveryCode: string,
  photoKey?: string | null,
): Promise<OrderDetail> {
  requireUuid(orderId)

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.rider_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    requireStatus(order, 'in_transit', 'Only in-transit orders can be delivered')
    if (!order.delivery_otp_hash) {
      throw new ApiError('DELIVERY_CODE_INVALID', 422, 'Delivery code is invalid')
    }

    const valid = await verifyOtp(deliveryCode, order.delivery_otp_hash)
    if (!valid) throw new ApiError('DELIVERY_CODE_INVALID', 422, 'Delivery code is invalid')

    await repo.markDelivered(tx, orderId)
    await repo.incrementRiderCompleted(tx, actor.id)
    if (photoKey) {
      await repo.insertPhoto(tx, {
        orderId,
        kind: 'dropoff',
        storageKey: photoKey,
        takenBy: actor.id,
      })
    }
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.delivered,
      data: photoKey ? { photoKey } : undefined,
    })

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  const detail = repo.toOrderDetail(row)
  await announceProgress(row, detail, 'Your package was delivered. Tap to rate your rider.')
  return detail
}

export async function completeOrder(actor: OrderActor, orderId: string): Promise<OrderDetail> {
  requireUuid(orderId)

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.customer_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    requireStatus(order, 'delivered', 'Only delivered orders can be completed')

    await repo.markCompleted(tx, orderId)
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.completed,
    })

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  return repo.toOrderDetail(row)
}

export async function raisePrice(
  actor: OrderActor,
  orderId: string,
  price: number,
): Promise<OrderDetail> {
  requireUuid(orderId)

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.customer_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    requireStatus(order, 'searching', 'Only searching orders can change price')

    const min = Number(order.min_price)
    const max = Number(order.max_price)
    if (!Number.isSafeInteger(price) || price < min || price > max) {
      throw new ApiError(
        'ORDER_PRICE_OUT_OF_RANGE',
        422,
        `price must be an integer between ${min} and ${max}`,
        { min, max },
      )
    }
    if (price <= Number(order.proposed_price)) {
      throw ApiError.validation('New price must be higher than the current price')
    }

    await repo.updateProposedPrice(tx, orderId, price)
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.priceRaised,
      data: { price, previous: Number(order.proposed_price) },
    })

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  const detail = repo.toOrderDetail(row)
  await publishRiderFeed(REALTIME_EVENTS.requestNew, repo.toOrderSummary(row), orderId)
  return detail
}

export async function acceptFixedPrice(actor: OrderActor, orderId: string): Promise<OrderDetail> {
  requireUuid(orderId)
  const profile = await repo.findRiderProfile(actor.id)
  if (profile?.status !== 'approved') {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Your rider account is not approved')
  }

  let feeEntry: Awaited<ReturnType<typeof walletService.accrueFee>>['entry'] | null = null
  const tiers = await getFeeTiers()

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    if (order.customer_id === actor.id) {
      throw ApiError.forbidden('You cannot accept your own order')
    }
    requireStatus(order, 'searching', 'This order is no longer available')
    if (!order.auto_accept) {
      throw new ApiError('OFFER_REQUIRED', 409, 'This order requires an offer')
    }

    const fee = feeForDistance(Number(order.distance_m), tiers)
    const accrual = await walletService.accrueFee(tx, {
      riderId: actor.id,
      orderId,
      fee,
      note: `Commission for order ${orderId}`,
    })
    feeEntry = accrual.entry

    await repo.markConfirmed(tx, {
      orderId,
      riderId: actor.id,
      agreedPrice: Number(order.proposed_price),
      platformFee: fee,
    })

    const rejectedOfferIds = await offersRepo.closePendingForOrder(tx, orderId, 'rejected')
    for (const offerId of rejectedOfferIds) await cancelJob(tx, `offer-expire:${offerId}`)

    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.fixedPriceAccepted,
      data: { price: Number(order.proposed_price), platformFee: fee },
    })

    await cancelJob(tx, `order-expire:${orderId}`)

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  if (feeEntry) await walletService.publishWallet(actor.id, feeEntry)
  const detail = repo.toOrderDetail(row)
  await publishOrder(orderId, REALTIME_EVENTS.orderConfirmed, detail, orderId)
  await publishUser(row.customer_id, REALTIME_EVENTS.orderConfirmed, detail, orderId)
  await publishUser(actor.id, REALTIME_EVENTS.orderConfirmed, detail, orderId)
  await publishRiderFeed(REALTIME_EVENTS.requestClosed, { orderId }, orderId)
  await enqueue(sql, 'notify.push', { userId: row.customer_id, type: 'order.confirmed', orderId })
  return detail
}

export async function setPickupPin(
  actor: OrderActor,
  orderId: string,
  lat: number | undefined,
  lng: number | undefined,
): Promise<OrderDetail> {
  requireUuid(orderId)
  const point = parsePoint(lat, lng)

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.rider_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    requireStatus(order, 'confirmed', 'The pickup pin can only be set before pickup')

    await repo.markPickupPin(tx, orderId, point.lat, point.lng)
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.pickupPinSet,
      data: { lat: point.lat, lng: point.lng },
    })

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  return repo.toOrderDetail(row)
}

export async function riderCancel(
  actor: OrderActor,
  orderId: string,
  reason: string,
): Promise<OrderDetail> {
  requireUuid(orderId)

  const row = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order || order.rider_id !== actor.id) {
      throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    }
    if (order.status !== 'confirmed' && order.status !== 'in_transit') {
      throw new ApiError('ORDER_CANCEL_NOT_ALLOWED', 409, 'This order can no longer be cancelled', {
        status: order.status,
      })
    }

    const cancelReason = reason.trim()
    await repo.markCancelled(tx, {
      orderId,
      cancelledBy: actor.id,
      reason: cancelReason,
    })
    await repo.incrementRiderCancelled(tx, actor.id)

    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.riderCancelled,
      data: { reason: cancelReason, feeKept: true },
    })

    await cancelJob(tx, `order-expire:${orderId}`)

    const updated = await repo.findByIdForUpdate(tx, orderId)
    if (!updated) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    return updated
  })

  const detail = repo.toOrderDetail(row)
  await publishOrder(orderId, REALTIME_EVENTS.orderStatus, detail, orderId)
  await publishUser(row.customer_id, REALTIME_EVENTS.orderStatus, detail, orderId)
  await publishUser(actor.id, REALTIME_EVENTS.orderStatus, detail, orderId)
  await enqueue(sql, 'notify.push', {
    userId: row.customer_id,
    type: 'order.cancelled',
    orderId,
    body: 'Your rider cancelled this delivery.',
  })
  return detail
}

export async function rateOrder(
  actor: OrderActor,
  orderId: string,
  stars: number,
  comment: string | null,
): Promise<{ id: string; stars: number; comment: string | null }> {
  requireUuid(orderId)
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw ApiError.validation('stars must be an integer between 1 and 5')
  }

  const order = await repo.findById(orderId)
  if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
  requireActorOrder(order, actor)
  if (order.status !== 'delivered' && order.status !== 'completed') {
    throw new ApiError('RATING_NOT_ALLOWED', 409, 'You can rate after the order is delivered')
  }
  if (!order.rider_id) throw new ApiError('RATING_NOT_ALLOWED', 409, 'No rider to rate')

  const toUser = actor.id === order.customer_id ? order.rider_id : order.customer_id
  const ratingId = newId()
  const trimmed = comment?.trim() || null

  try {
    await sql.begin(async (tx) => {
      await repo.insertRating(tx, {
        id: ratingId,
        orderId,
        fromUser: actor.id,
        toUser,
        stars,
        comment: trimmed,
      })
      await repo.updateUserRating(tx, toUser, stars)
      await repo.insertEvent(tx, {
        orderId,
        actorId: actor.id,
        type: ORDER_EVENT.rated,
        data: { stars, toUser },
      })
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError('RATING_ALREADY_EXISTS', 409, 'You already rated this order')
    }
    throw error
  }

  return { id: ratingId, stars, comment: trimmed }
}

export async function openDispute(
  actor: OrderActor,
  orderId: string,
  reason: string,
): Promise<{ id: string; status: string }> {
  requireUuid(orderId)
  const trimmed = reason.trim()
  if (trimmed.length < 5) throw ApiError.validation('reason must be at least 5 characters')

  const disputeId = await sql.begin(async (tx) => {
    const order = await repo.findByIdForUpdate(tx, orderId)
    if (!order) throw new ApiError('ORDER_NOT_FOUND', 404, 'Order not found')
    requireActorOrder(order, actor)
    if (!['confirmed', 'in_transit', 'delivered', 'completed'].includes(order.status)) {
      throw new ApiError('ORDER_STATUS_INVALID', 409, 'This order cannot be disputed', {
        status: order.status,
      })
    }

    const existing = await repo.findOpenDispute(orderId)
    if (existing) throw new ApiError('CONFLICT', 409, 'This order already has an open dispute')

    const id = newId()
    await repo.insertDispute(tx, { id, orderId, openedBy: actor.id, reason: trimmed })
    await repo.markDisputed(tx, orderId)
    await repo.insertEvent(tx, {
      orderId,
      actorId: actor.id,
      type: ORDER_EVENT.disputed,
      data: { disputeId: id, reason: trimmed },
    })
    return id
  })

  const detail = await repo.findById(orderId)
  if (detail) {
    await publishOrder(orderId, REALTIME_EVENTS.orderStatus, repo.toOrderDetail(detail), orderId)
  }

  return { id: disputeId, status: 'open' }
}

export async function listAvailableOrders(
  actor: OrderActor,
  query: AvailableOrdersQuery,
): Promise<AvailableOrder[]> {
  const profile = await repo.findRiderProfile(actor.id)
  if (profile?.status !== 'approved') {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Your rider account is not approved')
  }

  let lat = query.lat
  let lng = query.lng
  if ((lat === undefined) !== (lng === undefined)) {
    throw ApiError.validation('Both lat and lng are required')
  }
  if (lat === undefined || lng === undefined) {
    if (profile.lastLat === null || profile.lastLng === null) {
      throw ApiError.validation('Set a location before searching for orders')
    }
    lat = profile.lastLat
    lng = profile.lastLng
  }

  const point = parsePoint(lat, lng)
  const radiusM = Math.min(
    RIDER_DISCOVERY_MAX_RADIUS_M,
    Math.max(500, Math.trunc(query.radiusM ?? RIDER_DISCOVERY_DEFAULT_RADIUS_M)),
  )
  const limit = clampLimit(query.limit, RIDER_DISCOVERY_DEFAULT_LIMIT, RIDER_DISCOVERY_MAX_LIMIT)

  const rows = await repo.listAvailableForRider({
    riderId: actor.id,
    lat: point.lat,
    lng: point.lng,
    radiusM,
    limit,
  })
  return rows.map(repo.toAvailableOrder)
}
