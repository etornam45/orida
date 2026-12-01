import { View } from 'react-native'
import { IconDuotone } from './icon'
import { type Coordinates, NavigateButton } from './navigate-button'
import { Text } from './text'
import { colors } from './theme'

const BADGE = 40

/**
 * One stop on a trip: the standard pickup or drop-off icon, a small label, and the address.
 * With `point` it also has a button that opens the stop in the maps app.
 */
export function PlaceRow({
  kind,
  text,
  point,
}: {
  kind: 'pickup' | 'dropoff'
  text: string
  point?: Coordinates
}) {
  const pickup = kind === 'pickup'
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View
        style={{
          width: BADGE,
          height: BADGE,
          borderRadius: BADGE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primarySoft,
        }}
      >
        <IconDuotone name={pickup ? 'package' : 'packageOpen'} color={colors.primary} size={24} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" tone="muted">
          {pickup ? 'Pickup' : 'Drop-off'}
        </Text>
        <Text variant="body" style={{ fontWeight: '500' }} numberOfLines={1}>
          {text}
        </Text>
      </View>
      {point ? (
        <NavigateButton point={point} label={`Open ${pickup ? 'pickup' : 'drop-off'} in maps`} />
      ) : null}
    </View>
  )
}
