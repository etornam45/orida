import React from 'react'
import { View, StyleSheet, type ViewProps } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export type BannerTone = 'info' | 'success' | 'warning' | 'danger' | 'money'

export interface BannerProps extends ViewProps {
  title?: string
  message: string
  tone?: BannerTone
  icon?: React.ReactNode
  action?: React.ReactNode
}

export function Banner({
  title,
  message,
  tone = 'info',
  icon,
  action,
  style,
  ...props
}: BannerProps) {
  const { colors, radius, space } = useTheme()

  let bg = colors.surfaceMuted
  let textCol = colors.text
  let border = colors.border

  if (tone === 'warning') {
    bg = colors.warningMuted
    textCol = colors.warningText
    border = colors.warning
  } else if (tone === 'danger') {
    bg = colors.dangerMuted
    textCol = colors.dangerText
    border = colors.danger
  } else if (tone === 'success') {
    bg = colors.successMuted
    textCol = colors.successText
    border = colors.success
  } else if (tone === 'money') {
    bg = colors.moneyMuted
    textCol = colors.moneyText
    border = colors.money
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: bg,
          borderColor: border,
          borderRadius: radius.md,
          padding: space[3],
        },
        style,
      ]}
      {...props}
    >
      <View style={styles.contentRow}>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        <View style={styles.textContainer}>
          {title ? (
            <Text variant="headline" style={{ color: textCol, marginBottom: 2 }}>
              {title}
            </Text>
          ) : null}
          <Text variant="small" style={{ color: textCol }}>
            {message}
          </Text>
        </View>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    minHeight: 48,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  action: {
    marginLeft: 8,
  },
})
