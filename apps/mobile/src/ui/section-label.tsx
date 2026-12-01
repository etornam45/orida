import { Text } from './text'

/** Small uppercase caption above a block of content, matching the titles on Group cards. */
export function SectionLabel({ label }: { label: string }) {
  return (
    <Text variant="caption" tone="muted" style={{ fontWeight: '500', letterSpacing: 0.6 }}>
      {label.toUpperCase()}
    </Text>
  )
}
