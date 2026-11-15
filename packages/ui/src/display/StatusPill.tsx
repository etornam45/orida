import React from 'react'
import { View, StyleSheet, type ViewProps } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'brand'

export interface StatusPillProps extends ViewProps {
  label: string
  tone?: StatusTone
  icon?: React.ReactNode
}

export function StatusPill({ label, tone = 'neutral', icon, style, ...props }: StatusPillProps) {
  const { colors, radius, space } = useTheme()

  let bg = colors.surfaceMuted
  let textCol = colors.textMuted

  if (tone === 'success') {
    bg = colors.successMuted
    textCol = colors.successText
  } else if (tone === 'warning') {
    bg = colors.warningMuted
    textCol = colors.warningText
  } else if (tone === 'danger') {
    bg = colors.dangerMuted
    textCol = colors.dangerText
  } else if (tone === 'brand') {
    bg = colors.brandMuted
    textCol = colors.brandText
  }

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: bg,
          borderRadius: radius.full,
          paddingHorizontal: space[2],
          paddingVertical: 4,
        },
        style,
      ]}
      {...props}
    >
      {icon ? <View style={{ marginRight: 4 }}>{icon}</View> : null}
      <Text
        variant="caption"
        style={{ color: textCol, fontWeight: '700' }}
      >
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
})
