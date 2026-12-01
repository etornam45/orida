import { ghsToPesewas, pesewasToGhs } from '@orida/shared'

export function firstName(fullName: string | null | undefined): string {
  const name = fullName?.trim()
  if (!name) return ''
  return name.split(/\s+/)[0] ?? ''
}

export function statusLabel(status: string): string {
  return status.replaceAll('_', ' ')
}

export function parseGhs(input: string): number | null {
  const trimmed = input.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const pesewas = ghsToPesewas(Number(trimmed))
  if (!Number.isSafeInteger(pesewas) || pesewas < 1) return null
  return pesewas
}

export function formatGhsInput(pesewas: number): string {
  return pesewasToGhs(pesewas).toFixed(2)
}

export function localPhone(e164: string | null | undefined): string {
  if (!e164) return ''
  const digits = e164.replace(/\D/g, '')
  if (digits.startsWith('233') && digits.length === 12) return `0${digits.slice(3)}`
  if (digits.length === 10 && digits.startsWith('0')) return digits
  return ''
}

export function mapsNavigateUrl(lat: number, lng: number): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${lat},${lng}`,
    travelmode: 'driving',
    dir_action: 'navigate',
  })
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} d ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
