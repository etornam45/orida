import { useState } from 'react'
import { TextInput, type TextInputProps, type TextStyle, View } from 'react-native'
import { Text } from './text'
import { borderWidth, colors, controlHeight, radius, space, type } from './theme'

export function TextField({
  error,
  inputStyle,
  ...props
}: TextInputProps & {
  error?: string | null
  // Overrides on top of the standard field look (e.g. a large centered code).
  inputStyle?: TextStyle
}) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: space[8] }}>
      <TextInput
        {...props}
        placeholderTextColor={colors.muted}
        onFocus={(event) => {
          setFocused(true)
          props.onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          props.onBlur?.(event)
        }}
        style={{
          height: controlHeight,
          borderWidth,
          borderColor: error ? colors.danger : focused ? colors.primary : colors.hairline,
          borderRadius: radius,
          paddingHorizontal: space[16],
          color: colors.ink,
          backgroundColor: colors.paper,
          fontSize: type.body.fontSize,
          ...inputStyle,
        }}
      />
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : null}
    </View>
  )
}
