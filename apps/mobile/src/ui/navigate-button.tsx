import * as Linking from 'expo-linking'
import { Pressable } from 'react-native'
import { mapsNavigateUrl } from '@/lib/format'
import { Icon } from './icon'
import { colors } from './theme'

export interface Coordinates {
  lat: number
  lng: number
}

/** Small round button that opens `point` in the maps app with directions. */
export function NavigateButton({
  point,
  label,
  size = 36,
}: {
  point: Coordinates
  label: string
  size?: number
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => void Linking.openURL(mapsNavigateUrl(point.lat, point.lng))}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.hairline : colors.primarySoft,
      })}
    >
      <Icon name="navigationLine" color={colors.primary} size={size * 0.55} />
    </Pressable>
  )
}
