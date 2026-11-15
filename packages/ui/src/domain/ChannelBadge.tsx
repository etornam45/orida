import React from 'react'
import { View, StyleSheet, Text as RNText } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export interface ChannelBadgeProps {
  channel: 'app' | 'admin' | 'ussd' | 'whatsapp'
}

export function ChannelBadge({ channel }: ChannelBadgeProps) {
  const { colors, radius, space } = useTheme()

  if (channel === 'app') return null

  let label = 'Admin Order'
  let bg = colors.brandMuted
  let textCol = colors.brandText

  if (channel === 'ussd') {
    label = 'USSD Order'
    bg = colors.warningMuted
    textCol = colors.warningText
  } else if (channel === 'whatsapp') {
    label = 'WhatsApp Order'
    bg = colors.successMuted
    textCol = colors.successText
  }

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderRadius: radius.full,
          paddingHorizontal: space[2],
          paddingVertical: 3,
        },
      ]}
    >
      <Text variant="caption" style={{ color: textCol, fontWeight: '700' }}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
  },
})
