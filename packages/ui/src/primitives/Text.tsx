import React from 'react'
import { Text as RNText, type TextProps as RNTextProps, StyleSheet } from 'react-native'
import { useTheme } from '../theme'
import { type as typeTokens } from '../theme/tokens'

export type TextVariant = keyof typeof typeTokens

export interface TextProps extends RNTextProps {
  variant?: TextVariant
  color?: string
  align?: 'left' | 'center' | 'right'
}

export function Text({
  variant = 'body',
  color,
  align,
  style,
  children,
  ...props
}: TextProps) {
  const { colors, type } = useTheme()
  const baseStyle = type[variant]

  return (
    <RNText
      maxFontSizeMultiplier={1.3}
      style={[
        baseStyle,
        { color: color ?? colors.text },
        align ? { textAlign: align } : null,
        style,
      ]}
      {...props}
    >
      {children}
    </RNText>
  )
}
