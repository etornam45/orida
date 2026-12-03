export function ghs(pesewas: number | string | null | undefined): string {
  if (pesewas === null || pesewas === undefined) return '-'
  return `GHS ${(Number(pesewas) / 100).toFixed(2)}`
}

export function ghsToPesewas(input: string): number | null {
  const trimmed = input.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const pesewas = Math.round(Number(trimmed) * 100)
  return Number.isSafeInteger(pesewas) && pesewas >= 1 ? pesewas : null
}

export function label(value: string): string {
  const text = value.replaceAll('_', ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function distance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function localPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '')
  return digits.startsWith('233') && digits.length === 12 ? `0${digits.slice(3)}` : e164
}

export type PillTone = 'active' | 'done' | 'ended' | 'danger'

export function statusTone(status: string): PillTone {
  switch (status) {
    case 'delivered':
    case 'completed':
    case 'approved':
    case 'resolved':
      return 'done'
    case 'cancelled':
    case 'rejected':
    case 'expired':
      return 'ended'
    case 'suspended':
    case 'blocked':
    case 'disputed':
      return 'danger'
    default:
      return 'active'
  }
}
