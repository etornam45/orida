import { formatGhs } from '@orida/shared'
import { Pressable, View } from 'react-native'
import type { StatusTone } from '@/lib/order-status'
import type { IconName } from './icon'
import { RouteStops } from './route-stops'
import { StatusPill } from './status-pill'
import { Text } from './text'
import { colors, radius } from './theme'

/** One order in the list: status and age on top, the route in the middle, price below. */
export function OrderCard({
  status,
  placed,
  from,
  to,
  price,
  detail,
  onPress,
}: {
  status: { label: string; tone: StatusTone; icon: IconName }
  placed: string
  from: string
  to: string
  price: number
  detail: string
  onPress?: () => void
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        gap: 8,
        padding: 12,
        borderRadius: radius,
        backgroundColor: pressed ? colors.primarySoft : colors.white,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <StatusPill icon={status.icon} label={status.label} tone={status.tone} />
        <Text variant="caption" tone="muted">
          {placed}
        </Text>
      </View>
      <RouteStops from={from} to={to} />
      {/* Pulled out past the card padding so the divider runs edge to edge. */}
      <View style={{ height: 1, marginHorizontal: -12, backgroundColor: colors.hairline }} />
      <View
        style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}
      >
        <Text variant="body" style={{ fontWeight: '500' }}>
          {formatGhs(price)}
        </Text>
        <Text variant="caption" tone="muted">
          {detail}
        </Text>
      </View>
    </Pressable>
  )
}
