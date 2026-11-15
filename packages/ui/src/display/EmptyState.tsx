import React from 'react'
import { View, StyleSheet, type ViewProps } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'
import { Button } from '../actions/Button'

export interface EmptyStateProps extends ViewProps {
  icon?: React.ReactNode
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  style,
  ...props
}: EmptyStateProps) {
  const { colors, space } = useTheme()

  return (
    <View style={[styles.container, style]} {...props}>
      {icon ? <View style={{ marginBottom: space[2] }}>{icon}</View> : null}
      <Text variant="heading" color={colors.text} align="center">
        {title}
      </Text>
      {description ? (
        <Text
          variant="body"
          color={colors.textMuted}
          align="center"
          style={{ marginTop: space[1], maxWidth: 280 }}
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          variant="primary"
          size="md"
          style={{ marginTop: space[4] }}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
})
