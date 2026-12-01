import { useEffect, useState } from 'react'
import { Text } from './text'

export function Countdown({
  until,
  variant = 'display',
  tone,
}: {
  until: string
  variant?: 'display' | 'title' | 'body' | 'caption'
  tone?: 'ink' | 'muted' | 'primary'
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const seconds = Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000))
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return (
    <Text variant={variant} tone={tone}>{`${minutes}:${rest.toString().padStart(2, '0')}`}</Text>
  )
}
