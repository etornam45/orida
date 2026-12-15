import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { fonts, space } from './theme'

const AnimatedPath = Animated.createAnimatedComponent(Path)

const OUTER_PATH =
  'M366.15 1.40288C382.085 -3.16921 399.083 3.7054 407.373 18.0747L523.731 219.767C528.413 227.882 529.764 237.5 527.498 246.593L471.185 472.576C467.173 488.676 452.727 499.974 436.15 499.976L203.474 500C194.112 500.001 185.115 496.362 178.382 489.852L11.0251 328.044C-0.898056 316.516 -3.44955 298.343 4.83736 283.972L121.155 82.2562C125.835 74.1399 133.481 68.1601 142.481 65.578L366.15 1.40288Z'

const INNER_PATH =
  'M343.739 63.8265C357.958 59.7835 373.124 65.8626 380.521 78.5691L450.476 198.745C454.654 205.921 455.859 214.426 453.837 222.467L419.982 357.116C416.402 371.353 403.512 381.344 388.721 381.345L248.835 381.36C240.482 381.36 232.455 378.143 226.446 372.386L125.831 275.974C115.192 265.78 112.916 249.71 120.31 237.002L190.24 116.813C194.416 109.636 201.239 104.348 209.268 102.064L343.739 63.8265Z'

const ART_WIDTH = 529
const ART_HEIGHT = 500
const LOGO_SIZE = 80
const STROKE_WIDTH = 12
const PAD = STROKE_WIDTH
const SCALE = LOGO_SIZE / ART_WIDTH
const SVG_WIDTH = (ART_WIDTH + PAD * 2) * SCALE
const SVG_HEIGHT = (ART_HEIGHT + PAD * 2) * SCALE
const VIEWBOX = `${-PAD} ${-PAD} ${ART_WIDTH + PAD * 2} ${ART_HEIGHT + PAD * 2}`
const INNER_ORIGIN = `${(285 + PAD) * SCALE}px ${(222 + PAD) * SCALE}px`
/** Measured length of OUTER_PATH — must match so the tip never jumps or stalls. */
const PATH_LENGTH = 1624

const STROKE_MS = 1400
const FILL_MS = 480
const INNER_MS = 480
const WORDMARK_MS = 480
const HOLD_MS = 900
const EXIT_MS = 320
const FILL_DELAY = STROKE_MS
const INNER_DELAY = STROKE_MS + 40
const WORDMARK_DELAY = STROKE_MS + 200
// Mount the app after the bloom finishes so Mapbox can't steal frames mid-fill.
const REVEAL_AT = WORDMARK_DELAY + WORDMARK_MS
const BG = '#005C29'
const SHELL = '#39FF64'

const settle = Easing.bezier(0.22, 1, 0.36, 1)

type Props = {
  ready: boolean
  /** Fires once the intro bloom is done so the app tree can mount under the splash. */
  onReveal?: () => void
  onFinish: () => void
}

/**
 * Stroke Draw & Fill Bloom splash: traces the neon outer shell at constant speed,
 * then blooms the fill / cutout / wordmark via native view opacity (not SVG props).
 */
export function AnimatedSplash({ ready, onReveal, onFinish }: Props) {
  const insets = useSafeAreaInsets()
  const [started, setStarted] = useState(false)
  const [animationDone, setAnimationDone] = useState(false)
  const exiting = useRef(false)
  const nativeHidden = useRef(false)
  const onRevealRef = useRef(onReveal)
  onRevealRef.current = onReveal

  const drawn = useSharedValue(0)
  const fillProgress = useSharedValue(0)
  const innerScale = useSharedValue(0.72)
  const innerOpacity = useSharedValue(0)
  const wordmarkOpacity = useSharedValue(0)
  const wordmarkY = useSharedValue(10)
  const overlayOpacity = useSharedValue(1)
  const logoScale = useSharedValue(1)

  const hideNative = () => {
    if (nativeHidden.current) return
    nativeHidden.current = true
    setStarted(true)
    void SplashScreen.hideAsync().catch(() => undefined)
  }

  useEffect(() => {
    if (!started) return

    drawn.value = withTiming(PATH_LENGTH, {
      duration: STROKE_MS,
      easing: Easing.linear,
    })

    // Native view opacity/scale — smoother than animating SVG fillOpacity.
    fillProgress.value = withDelay(
      FILL_DELAY,
      withTiming(1, { duration: FILL_MS, easing: settle }),
    )
    innerOpacity.value = withDelay(
      INNER_DELAY,
      withTiming(1, { duration: INNER_MS * 0.55, easing: Easing.out(Easing.quad) }),
    )
    innerScale.value = withDelay(
      INNER_DELAY,
      withTiming(1, { duration: INNER_MS, easing: settle }),
    )
    wordmarkOpacity.value = withDelay(
      WORDMARK_DELAY,
      withTiming(1, { duration: WORDMARK_MS, easing: Easing.out(Easing.quad) }),
    )
    wordmarkY.value = withDelay(
      WORDMARK_DELAY,
      withTiming(0, { duration: WORDMARK_MS, easing: settle }),
    )

    const revealTimer = setTimeout(() => onRevealRef.current?.(), REVEAL_AT)
    const doneTimer = setTimeout(
      () => setAnimationDone(true),
      REVEAL_AT + HOLD_MS,
    )
    return () => {
      clearTimeout(revealTimer)
      clearTimeout(doneTimer)
      cancelAnimation(drawn)
      cancelAnimation(fillProgress)
      cancelAnimation(innerScale)
      cancelAnimation(innerOpacity)
      cancelAnimation(wordmarkOpacity)
      cancelAnimation(wordmarkY)
    }
  }, [started, drawn, fillProgress, innerScale, innerOpacity, wordmarkOpacity, wordmarkY])

  useEffect(() => {
    if (!animationDone || !ready || exiting.current) return
    exiting.current = true
    logoScale.value = withTiming(1.04, { duration: EXIT_MS, easing: settle })
    overlayOpacity.value = withTiming(
      0,
      { duration: EXIT_MS, easing: Easing.in(Easing.quad) },
      (finished) => {
        if (finished) runOnJS(onFinish)()
      },
    )
  }, [animationDone, ready, logoScale, overlayOpacity, onFinish])

  const shellStrokeProps = useAnimatedProps(() => ({
    strokeDashoffset: PATH_LENGTH - drawn.value,
  }))

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }))

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }))

  const fillStyle = useAnimatedStyle(() => ({
    opacity: fillProgress.value,
    transform: [{ scale: 0.94 + fillProgress.value * 0.06 }],
  }))

  const innerStyle = useAnimatedStyle(() => ({
    opacity: innerOpacity.value,
    transform: [{ scale: innerScale.value }],
  }))

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOpacity.value,
    transform: [{ translateY: wordmarkY.value }],
  }))

  return (
    <Animated.View
      pointerEvents="none"
      onLayout={hideNative}
      style={[styles.overlay, overlayStyle]}
    >
      <Animated.View style={[styles.logoFrame, logoStyle]}>
        {/* Fill bloom on a native layer so opacity runs on the UI thread. */}
        <Animated.View style={[styles.layer, fillStyle]}>
          <Svg width={SVG_WIDTH} height={SVG_HEIGHT} viewBox={VIEWBOX}>
            <Path d={OUTER_PATH} fill={SHELL} />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.innerLayer, innerStyle]}>
          <Svg width={SVG_WIDTH} height={SVG_HEIGHT} viewBox={VIEWBOX}>
            <Path d={INNER_PATH} fill={BG} />
          </Svg>
        </Animated.View>

        {/* Stroke sits on top; only dash offset is animated via SVG props. */}
        <Svg
          width={SVG_WIDTH}
          height={SVG_HEIGHT}
          viewBox={VIEWBOX}
          style={StyleSheet.absoluteFill}
        >
          <AnimatedPath
            d={OUTER_PATH}
            fill="none"
            stroke={SHELL}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${PATH_LENGTH} ${PATH_LENGTH}`}
            animatedProps={shellStrokeProps}
          />
        </Svg>
      </Animated.View>

      <Animated.Text
        style={[
          styles.wordmark,
          { bottom: insets.bottom + space[32], fontFamily: fonts.semibold },
          wordmarkStyle,
        ]}
      >
        Orida
      </Animated.Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  logoFrame: {
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
  },
  layer: {
    ...StyleSheet.absoluteFill,
  },
  innerLayer: {
    ...StyleSheet.absoluteFill,
    transformOrigin: INNER_ORIGIN,
  },
  wordmark: {
    position: 'absolute',
    alignSelf: 'center',
    color: '#FFFFFF',
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: 0.6,
  },
})
