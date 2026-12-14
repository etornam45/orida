import { Text as NativeText, type TextProps, type TextStyle } from 'react-native'
import { colors, type Tone, type TypeVariant, type } from './theme'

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
  return (
    <NativeText
      {...props}
      style={[
        type[variant],
        { color: tone === 'primary' ? colors.primaryDark : colors[tone], textAlign: align },
        style,
      ]}
    />
  )
}
