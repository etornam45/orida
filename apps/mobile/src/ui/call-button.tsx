import * as Linking from 'expo-linking'
import { Pressable } from 'react-native'
import { Icon } from './icon'
import { colors } from './theme'

/** Round primary button that opens the phone dialer for `phone`. */
export function CallButton({
  phone,
  label,
  size = 48,
}: {
  phone: string
  label: string
  size?: number
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => void Linking.openURL(`tel:${phone}`)}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.primaryDark : colors.primary,
      })}
    >
      <Icon name="phone" color={colors.white} size={size * 0.46} />
    </Pressable>
  )
}
