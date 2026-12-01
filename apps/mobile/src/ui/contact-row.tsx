import { View } from 'react-native'
import { Avatar } from './avatar'
import { CallButton } from './call-button'
import { Text } from './text'

/** Someone the rider deals with on a job: role, name (or number) and a call button. */
export function ContactRow({
  relation,
  name,
  phone,
  compact = false,
}: {
  relation: string
  name?: string | null
  phone: string
  // Tighter row for crowded sheets.
  compact?: boolean
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Avatar name={name} size={compact ? 40 : 48} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" tone="muted">
          {relation}
        </Text>
        <Text variant="body" style={{ fontWeight: '500' }} numberOfLines={1}>
          {name || phone}
        </Text>
        {name ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {phone}
          </Text>
        ) : null}
      </View>
      <CallButton phone={phone} label={`Call ${name || relation}`} size={compact ? 40 : 48} />
    </View>
  )
}
