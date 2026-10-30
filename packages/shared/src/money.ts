export const PESEWAS_PER_GHS = 100

export class MoneyError extends Error {
  readonly code = 'INVALID_MONEY'
  constructor(message: string) {
    super(message)
    this.name = 'MoneyError'
  }
}

export function assertPesewas(value: number, field = 'amount'): number {
  if (!Number.isSafeInteger(value))
    throw new MoneyError(`${field} must be an integer number of pesewas`)
  return value
}

export function ghsToPesewas(ghs: number): number {
  if (!Number.isFinite(ghs) || ghs < 0) throw new MoneyError('amount must be a positive number')
  return Math.round(ghs * PESEWAS_PER_GHS)
}

export function pesewasToGhs(pesewas: number): number {
  assertPesewas(pesewas)
  return pesewas / PESEWAS_PER_GHS
}

export function formatGhs(pesewas: number): string {
  assertPesewas(pesewas)
  return `GHS ${(pesewas / PESEWAS_PER_GHS).toFixed(2)}`
}

export function sumPesewas(values: readonly number[]): number {
  return values.reduce((total, value) => total + assertPesewas(value), 0)
}

export function roundToHalfCedi(pesewas: number): number {
  assertPesewas(pesewas)
  return Math.round(pesewas / 50) * 50
}
