import { View } from 'react-native'
import { IconDuotone } from './icon'
import { type Coordinates, NavigateButton } from './navigate-button'
import { Text } from './text'
import { colors } from './theme'

const ICON = 16

/**
 * Pickup and drop-off as two lines, joined by a primary connector between the icons. Give a
 * stop its coordinates to add a button that opens it in the maps app.
 */
export function RouteStops({
  from,
  to,
  fromPoint,
  toPoint,
}: {
  from: string
  to: string
  fromPoint?: Coordinates
  toPoint?: Coordinates
}) {
  return (
    <View>
      <Stop icon="package" text={from} point={fromPoint} label="Open pickup in maps" />
      <View
        style={{ marginLeft: ICON / 2 - 1, height: 8, width: 2, backgroundColor: colors.primary }}
      />
      <Stop icon="packageOpen" text={to} point={toPoint} label="Open drop-off in maps" />
    </View>
  )
}

function Stop({
  icon,
  text,
  point,
  label,
}: {
  icon: 'package' | 'packageOpen'
  text: string
  point?: Coordinates
  label: string
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <IconDuotone name={icon} color={colors.primary} size={ICON} />
      <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>
        {text}
      </Text>
      {point ? <NavigateButton point={point} label={label} size={32} /> : null}
    </View>
  )
}
