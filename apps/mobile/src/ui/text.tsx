import { Text as NativeText, StyleSheet, type TextProps, type TextStyle } from 'react-native'
import { colors, fontForWeight, type Tone, type TypeVariant, type } from './theme'

export function Text({
  variant = 'body',
  tone = 'ink',
  align,
  style,
  ...props
}: TextProps & {
  variant?: TypeVariant
  tone?: Tone
  align?: TextStyle['textAlign']
}) {
  const flat: TextStyle =
    StyleSheet.flatten([
      type[variant] as TextStyle,
      { color: tone === 'primary' ? colors.primary : colors[tone], textAlign: align },
      style,
    ]) ?? {}
  const { fontWeight, fontFamily, ...rest } = flat
  return (
    <NativeText
      {...props}
      style={[rest, { fontFamily: fontFamily ?? fontForWeight(fontWeight) }]}
    />
  )
}
