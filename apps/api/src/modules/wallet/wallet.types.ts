import type { AccountStatus, LedgerEntryType, MomoNetwork, PaymentStatus } from '@orida/shared'

export interface WalletSnapshot {
  riderId: string
  balance: number
  creditLimit: number
  available: number
  status: AccountStatus
  negativeSince: string | null
  minOnlineAvailable: number
  dunning: {
    restrictAfterDays: number
    blockAfterDays: number
    restrictAt: string | null
    blockAt: string | null
  }
}

export interface LedgerEntry {
  id: number
  type: LedgerEntryType
  amount: number
  balanceAfter: number
  orderId: string | null
  topupId: string | null
  note: string | null
  createdAt: string
}

export interface Topup {
  id: string
  riderId: string
  amount: number
  currency: 'GHS'
  provider: string
  providerRef: string
  providerTxnId: string | null
  momoNetwork: MomoNetwork | null
  momoNumber: string | null
  status: PaymentStatus
  failureReason: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateTopupInput {
  id: string
  riderId: string
  amount: number
  provider: string
  providerRef: string
  momoNetwork: MomoNetwork
  momoNumber: string
}
