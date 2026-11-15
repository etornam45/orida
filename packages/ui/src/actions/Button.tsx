import React from 'react'
import {
  Pressable,
  ActivityIndicator,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'money'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<PressableProps, 'style'> {
  title: string
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  disabled?: boolean
  icon?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

export function Button({
  title,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  icon,
  style,
  onPress,
  ...props
}: ButtonProps) {
  const { colors, radius } = useTheme()

  const isInteractive = !disabled && !loading

  let bgColor = colors.brand
  let textColor = colors.textInverse
  let borderColor: string | undefined = undefined

  if (variant === 'secondary') {
    bgColor = colors.surfaceMuted
    textColor = colors.text
    borderColor = colors.border
  } else if (variant === 'ghost') {
    bgColor = 'transparent'
    textColor = colors.brand
  } else if (variant === 'danger') {
    bgColor = colors.danger
    textColor = colors.textInverse
  } else if (variant === 'money') {
    bgColor = colors.money
    textColor = colors.moneyText
  }

  if (disabled) {
    bgColor = colors.disabledBg
    textColor = colors.disabledText
    borderColor = undefined
  }

  // 56pt primary CTA height for 'lg'
  const height = size === 'lg' ? 56 : size === 'md' ? 44 : 36
  const paddingHorizontal = size === 'lg' ? 24 : size === 'md' ? 16 : 12

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      accessibilityLabel={title}
      disabled={!isInteractive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          paddingHorizontal,
          backgroundColor: bgColor,
          borderRadius: radius.md,
          borderColor,
          borderWidth: borderColor ? 1 : 0,
          opacity: pressed && isInteractive ? 0.85 : 1,
        },
        style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon}
          <Text
            variant="button"
            style={{ color: textColor, textAlign: 'center' }}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
})
