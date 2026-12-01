import { useEffect, useRef } from 'react'
import { Animated, Easing, View } from 'react-native'
import { colors } from './theme'

const RING_COUNT = 3
const PERIOD_MS = 2600

/**
 * Radar-style searching animation: rings expand from the center and fade out, staggered
 * so one is always on its way. Purely visual, so it never intercepts touches.
 */
export function Ripples({ size = 260, color = colors.primary }: { size?: number; color?: string }) {
  const rings = useRef(Array.from({ length: RING_COUNT }, () => new Animated.Value(0))).current

  useEffect(() => {
    const loops = rings.map((progress, index) => {
      progress.setValue(0)
      return Animated.sequence([
        Animated.delay((PERIOD_MS / RING_COUNT) * index),
        Animated.loop(
          Animated.timing(progress, {
            toValue: 1,
            duration: PERIOD_MS,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ),
      ])
    })
    for (const loop of loops) loop.start()
    return () => {
      for (const loop of loops) loop.stop()
    }
  }, [rings])

  return (
    <View
      pointerEvents="none"
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      {rings.map((progress, index) => (
        <Animated.View
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed, never reordered
          key={index}
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: color,
            backgroundColor: color,
            opacity: progress.interpolate({
              inputRange: [0, 0.15, 1],
              outputRange: [0, 0.28, 0],
            }),
            transform: [
              {
                scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.12, 1] }),
              },
            ],
          }}
        />
      ))}
    </View>
  )
}
