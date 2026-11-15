import React from 'react'
import { View, StyleSheet, type ViewProps, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context'
import { useTheme } from '../theme'

export interface ScreenProps extends ViewProps {
  children?: React.ReactNode
  backgroundColor?: string
  contentStyle?: StyleProp<ViewStyle>
  edges?: ('top' | 'bottom' | 'left' | 'right')[]
  extendTop?: boolean
  extendBottom?: boolean
}

/**
 * Screen wrapper that extends background beyond the device safe areas (status bar, home bar, notches)
 * while padding interior content inside the safe area.
 */
export function Screen({
  children,
  backgroundColor,
  style,
  contentStyle,
  edges = ['top', 'bottom'],
  extendTop = true,
  extendBottom = false,
  ...props
}: ScreenProps) {
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()

  const bg = backgroundColor ?? colors.bg

  const paddingTop = edges.includes('top') ? insets.top : 0
  const paddingBottom = edges.includes('bottom') ? insets.bottom : 0
  const paddingLeft = edges.includes('left') ? insets.left : 0
  const paddingRight = edges.includes('right') ? insets.right : 0

  return (
    <View style={[styles.root, { backgroundColor: bg }, style]} {...props}>
      <View
        style={[
          styles.content,
          {
            paddingTop,
            paddingBottom,
            paddingLeft,
            paddingRight,
          },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
})
