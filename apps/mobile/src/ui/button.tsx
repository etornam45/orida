import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { Text } from './text'
import { borderWidth, colors, controlHeight, radius } from './theme'

const SMALL_HEIGHT = 36

type Variant = 'primary' | 'secondary' | 'quiet'

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  flex,
  tone = 'ink',
  small = false,
}: {
  label: string
  onPress: () => void
  variant?: Variant
  disabled?: boolean
  flex?: boolean
  tone?: 'ink' | 'danger'
  // Shorter, for buttons that sit inside cards next to other content.
  small?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        flex ? { flex: 1 } : null,
        face(variant, pressed, disabled, tone, small),
      ]}
    >
      {() => (
        <Text
          variant="body"
          align="center"
          tone={labelTone(variant, disabled, tone)}
          style={{ fontWeight: '500' }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  )
}

function face(
  variant: Variant,
  pressed: boolean,
  disabled: boolean | undefined,
  tone: 'ink' | 'danger',
  small: boolean,
): StyleProp<ViewStyle> {
  const base: ViewStyle = {
    height: small ? SMALL_HEIGHT : controlHeight,
    borderRadius: radius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: small ? 20 : 16,
  }
  if (disabled) {
    return {
      ...base,
      backgroundColor: colors.paper,
      borderWidth,
      borderColor: colors.hairline,
    }
  }
  if (variant === 'quiet') {
    return {
      ...base,
      backgroundColor: pressed ? colors.hairline : colors.paper,
    }
  }
  if (variant === 'secondary') {
    return {
      ...base,
      backgroundColor: pressed ? colors.primarySoft : colors.paper,
      borderWidth,
      borderColor: colors.primary,
    }
  }
  const danger = tone === 'danger'
  return {
    ...base,
    backgroundColor: danger ? colors.danger : pressed ? colors.primaryDark : colors.primary,
    borderWidth,
    borderColor: danger ? colors.danger : pressed ? colors.primaryDark : colors.primary,
  }
}

function labelTone(variant: Variant, disabled: boolean | undefined, tone: 'ink' | 'danger') {
  if (disabled) return 'muted' as const
  if (variant === 'quiet') return tone
  if (variant === 'primary') return 'paper' as const
  return 'primary' as const
}
