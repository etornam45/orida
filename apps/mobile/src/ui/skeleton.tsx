import { useEffect, useRef } from 'react'
import { Animated, Easing, type StyleProp, View, type ViewStyle } from 'react-native'
import { Stack } from './stack'
import { colors, iconSize, radius, rowHeight, space, type } from './theme'

const PULSE_MS = 1200

/** Rounded pulse block used as a loading placeholder. */
export function Skeleton({
  width,
  height,
  style,
}: {
  width?: number | `${number}%`
  height?: number
  style?: StyleProp<ViewStyle>
}) {
  const pulse = useRef(new Animated.Value(0)).current

  useEffect(() => {
    pulse.setValue(0)
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: PULSE_MS / 2,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: PULSE_MS / 2,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          height: height ?? type.body.lineHeight,
          borderRadius: radius,
          backgroundColor: colors.hairline,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
          ...(width != null ? { width } : { alignSelf: 'stretch' as const }),
        },
        style,
      ]}
    />
  )
}

/** Three order cards that mirror the list layout while orders or jobs load. */
export function OrderListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Stack space={8}>
      {Array.from({ length: count }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholder cards have no identity.
        <OrderCardSkeleton key={index} />
      ))}
    </Stack>
  )
}

function OrderCardSkeleton() {
  return (
    <View
      style={{
        gap: 8,
        padding: 12,
        borderRadius: radius,
        backgroundColor: colors.white,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Skeleton width={88} height={24} style={{ borderRadius: 6 }} />
        <Skeleton width={48} height={type.caption.lineHeight} />
      </View>
      <RouteStopsSkeleton />
      <View style={{ height: 1, marginHorizontal: -12, backgroundColor: colors.hairline }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Skeleton width={72} height={type.body.lineHeight} />
        <Skeleton width={56} height={type.caption.lineHeight} />
      </View>
    </View>
  )
}

function RouteStopsSkeleton() {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Skeleton width={16} height={16} style={{ borderRadius: 8 }} />
        <Skeleton height={type.body.lineHeight} style={{ flex: 1 }} />
      </View>
      <View style={{ marginLeft: 7, height: 8, width: 2, backgroundColor: colors.hairline }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Skeleton width={16} height={16} style={{ borderRadius: 8 }} />
        <Skeleton height={type.body.lineHeight} style={{ flex: 1 }} />
      </View>
    </View>
  )
}

/** Three list-row placeholders for earnings, wallet history, and similar screens. */
export function RowListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity.
        <RowSkeleton key={index} />
      ))}
    </View>
  )
}

function RowSkeleton() {
  return (
    <View
      style={{
        minHeight: rowHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[16],
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
      }}
    >
      <Skeleton width={iconSize} height={iconSize} style={{ borderRadius: iconSize / 2 }} />
      <Skeleton height={type.body.lineHeight} style={{ flex: 1, maxWidth: 140 }} />
      <View style={{ flex: 1 }} />
      <Skeleton width={56} height={type.body.lineHeight} />
    </View>
  )
}

/** Display-sized bar for earnings totals and wallet balance. */
export function PriceSkeleton() {
  return <Skeleton width={160} height={type.display.lineHeight} />
}

/** Bottom-sheet placeholder: status, route, and a short price bar. */
export function SheetSkeleton() {
  return (
    <Stack space={16}>
      <Skeleton width={96} height={24} style={{ borderRadius: 6 }} />
      <RouteStopsSkeleton />
      <Skeleton width={88} height={type.title.lineHeight} />
    </Stack>
  )
}
