import { ApiError, type DocType } from '@orida/shared'
import { sql } from '../../db/client'
import * as ordersRepo from '../orders/orders.repo'
import * as walletRepo from '../wallet/wallet.repo'
import * as walletService from '../wallet/wallet.service'
import * as repo from './riders.repo'

export interface ApplyInput {
  fullName: string
  vehicle: {
    plateNo: string
    makeModel?: string | null
    color?: string | null
    hasBox?: boolean
  }
}

export async function apply(userId: string, input: ApplyInput) {
  const existing = await repo.findProfile(userId)
  if (existing?.status === 'approved') {
    throw new ApiError('RIDER_ALREADY_APPLIED', 409, 'Your rider account is already approved')
  }
  if (existing?.status === 'suspended') {
    throw ApiError.forbidden('Your rider account is suspended. Contact Orida support.')
  }

  await sql.begin(async (tx) => {
    await repo.updateFullName(tx, userId, input.fullName)
    await repo.upsertProfile(tx, { userId, status: 'pending' })
    await repo.upsertVehicle(tx, {
      riderId: userId,
      plateNo: input.vehicle.plateNo,
      makeModel: input.vehicle.makeModel,
      color: input.vehicle.color,
      hasBox: input.vehicle.hasBox,
    })
    await walletRepo.ensureAccount(tx, userId)
  })

  const profile = await repo.findProfile(userId)
  const vehicle = await repo.findVehicle(userId)
  return { profile, vehicle }
}

export async function addDocument(
  userId: string,
  input: { type: DocType; storageKey: string; expiresOn?: string | null },
) {
  const profile = await repo.findProfile(userId)
  if (!profile) {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Submit a rider application first')
  }
  if (profile.status === 'suspended') {
    throw ApiError.forbidden('Your rider account is suspended')
  }
  return repo.insertDocument({
    riderId: userId,
    type: input.type,
    storageKey: input.storageKey,
    expiresOn: input.expiresOn,
  })
}

export async function listDocuments(userId: string) {
  return repo.listDocuments(userId)
}

export async function setPresence(
  userId: string,
  input: { online: boolean; lat?: number; lng?: number },
) {
  const profile = await repo.findProfile(userId)
  if (!profile) {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Submit a rider application first')
  }
  if (profile.status !== 'approved') {
    throw new ApiError('RIDER_NOT_APPROVED', 403, 'Your rider account is not approved')
  }

  if ((input.lat === undefined) !== (input.lng === undefined)) {
    throw ApiError.validation('Both lat and lng are required')
  }

  if (input.online) {
    const activeAsCustomer = await ordersRepo.countOpenForCustomer(userId)
    if (activeAsCustomer > 0) {
      throw new ApiError(
        'CUSTOMER_ORDER_ACTIVE',
        409,
        'Finish or cancel your order before going online',
      )
    }
    await walletService.assertCanGoOnline(userId)
    if (
      input.lat === undefined &&
      input.lng === undefined &&
      (profile.lastLat === null || profile.lastLng === null)
    ) {
      throw ApiError.validation('Set a location to go online')
    }
  }

  await repo.setPresence({ userId, online: input.online, lat: input.lat, lng: input.lng })
  const updated = await repo.findProfile(userId)
  return {
    online: updated?.isOnline ?? false,
    lastLocation:
      updated?.lastLat !== null && updated?.lastLng !== null
        ? { lat: updated?.lastLat, lng: updated?.lastLng }
        : null,
    lastSeenAt: updated?.lastSeenAt ?? null,
  }
}

export async function earnings(userId: string) {
  return repo.earnings(userId)
}

export async function me(userId: string) {
  const profile = await repo.findProfile(userId)
  if (!profile) throw new ApiError('RIDER_NOT_APPROVED', 404, 'Rider profile not found')
  const [vehicle, wallet] = await Promise.all([
    repo.findVehicle(userId),
    walletService.getWallet(userId),
  ])
  return { profile, vehicle, wallet }
}
