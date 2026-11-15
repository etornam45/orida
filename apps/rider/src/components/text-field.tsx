import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native'
import { colors, radius, spacing, type } from '@/theme'

interface TextFieldProps extends TextInputProps {
  label?: string
  hint?: string
}

export function TextField({ label, hint, style, ...props }: TextFieldProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={type.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, style]}
        {...props}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    fontSize: 17,
    color: colors.text,
  },
  hint: { fontSize: 12, color: colors.textMuted },
})
