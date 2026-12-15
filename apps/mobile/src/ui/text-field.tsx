import type { ReactNode } from 'react'
import { useState } from 'react'
import { TextInput, type TextInputProps, type TextStyle, View } from 'react-native'
import { Text } from './text'
import { borderWidth, colors, controlHeight, fontForWeight, radius, space, type } from './theme'

export function TextField({
  label,
  hint,
  error,
  leading,
  inputStyle,
  ...props
}: TextInputProps & {
  label?: string
  hint?: string
  error?: string | null
  leading?: ReactNode
  // Overrides on top of the standard field look (e.g. a large centered code).
  inputStyle?: TextStyle
}) {
  const [focused, setFocused] = useState(false)
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.hairline
  const {
    fontWeight: inputWeight,
    fontFamily: inputFontFamily,
    ...restInputStyle
  } = inputStyle ?? {}
  return (
    <View style={{ gap: space[8] }}>
      {label ? (
        <Text variant="caption" tone="muted" style={{ fontWeight: '500' }}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          height: controlHeight,
          flexDirection: 'row',
          alignItems: 'center',
          borderWidth,
          borderColor,
          borderRadius: radius,
          backgroundColor: colors.white,
          paddingHorizontal: space[16],
          gap: space[8],
        }}
      >
        {leading}
        <TextInput
          {...props}
          placeholderTextColor={colors.inactive}
          onFocus={(event) => {
            setFocused(true)
            props.onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            props.onBlur?.(event)
          }}
          style={{
            flex: 1,
            height: controlHeight,
            color: colors.ink,
            fontSize: type.body.fontSize,
            fontFamily: inputFontFamily ?? fontForWeight(inputWeight),
            ...restInputStyle,
          }}
        />
      </View>
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  )
}
