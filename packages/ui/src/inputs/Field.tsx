import React from 'react'
import {
  View,
  Text as RNText,
  TextInput,
  StyleSheet,
  type TextInputProps,
} from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export interface FieldProps extends TextInputProps {
  label: string
  error?: string | null
  hint?: string
  prefix?: React.ReactNode
  suffix?: React.ReactNode
}

export function Field({
  label,
  error,
  hint,
  prefix,
  suffix,
  style,
  ...props
}: FieldProps) {
  const { colors, radius, space } = useTheme()

  return (
    <View style={styles.container}>
      <Text variant="caption" color={colors.textMuted} style={styles.label}>
        {label}
      </Text>

      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        {prefix ? <View style={{ paddingLeft: space[3] }}>{prefix}</View> : null}
        <TextInput
          placeholderTextColor={colors.textSubtle}
          style={[
            styles.input,
            { color: colors.text, paddingHorizontal: space[3] },
            style,
          ]}
          {...props}
        />
        {suffix ? <View style={{ paddingRight: space[3] }}>{suffix}</View> : null}
      </View>

      {error ? (
        <Text variant="small" color={colors.danger} style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" color={colors.textMuted} style={styles.hint}>
          {hint}
        </Text>
      ) : null}
    </View>
  )
}

export function PhoneField(props: Omit<FieldProps, 'prefix' | 'keyboardType'>) {
  const { colors } = useTheme()
  return (
    <Field
      {...props}
      keyboardType="phone-pad"
      prefix={
        <Text variant="body" color={colors.textMuted} style={{ fontWeight: '700' }}>
          +233
        </Text>
      }
    />
  )
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { marginBottom: 2 },
  inputContainer: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 16,
  },
  error: { marginTop: 2 },
  hint: { marginTop: 2 },
})
