import React from 'react'
import { View, StyleSheet, type ViewProps } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export interface CodeDisplayProps extends ViewProps {
  code: string
  label?: string
}

export function CodeDisplay({ code, label = 'Delivery Code', style, ...props }: CodeDisplayProps) {
  const { colors, radius, space } = useTheme()
  const digits = code.slice(0, 4).split('')

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceMuted,
          borderRadius: radius.lg,
          padding: space[4],
        },
        style,
      ]}
      {...props}
    >
      <Text variant="caption" color={colors.textMuted} style={{ marginBottom: space[2] }}>
        {label}
      </Text>
      <View style={styles.boxesRow}>
        {digits.map((digit, index) => (
          <View
            key={index}
            style={[
              styles.digitBox,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderStrong,
                borderRadius: radius.md,
              },
            ]}
          >
            <Text variant="code" color={colors.brand} style={{ textAlign: 'center' }}>
              {digit}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  digitBox: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
