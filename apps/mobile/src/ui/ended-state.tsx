import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { type DuotoneName, IconDuotone } from './icon'
import { Text } from './text'
import { colors, space } from './theme'

const SIZES = {
  regular: { core: 96, halo: 144, icon: 48, top: space[32] },
  compact: { core: 56, halo: 88, icon: 32, top: 0 },
} as const

/**
 * Hero block for an order that finished without a delivery (expired, cancelled): a soft
 * haloed icon, a plain title and one line of explanation. Eases in when it appears.
 */
export function EndedState({
  icon,
  title,
  subtitle,
  compact = false,
}: {
  icon: DuotoneName
  title: string
  subtitle: string
  // Smaller mark and title, for use inside a bottom sheet.
  compact?: boolean
}) {
  const size = SIZES[compact ? 'compact' : 'regular']
  const enter = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 420, useNativeDriver: true }).start()
  }, [enter])

  return (
    <Animated.View
      style={{
        alignItems: 'center',
        gap: space[24],
        paddingTop: size.top,
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        ],
      }}
    >
      <View
        style={{
          width: size.halo,
          height: size.halo,
          borderRadius: size.halo / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primarySoft,
        }}
      >
        <View
          style={{
            width: size.core,
            height: size.core,
            borderRadius: size.core / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.white,
            shadowColor: colors.primary,
            shadowOpacity: 0.18,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 4,
          }}
        >
          <IconDuotone name={icon} color={colors.primary} size={size.icon} />
        </View>
      </View>
      <View style={{ gap: space[8], paddingHorizontal: space[16] }}>
        <Text variant={compact ? 'title' : 'display'} align="center">
          {title}
        </Text>
        <Text variant="body" tone="muted" align="center">
          {subtitle}
        </Text>
      </View>
    </Animated.View>
  )
}
