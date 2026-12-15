import { type ReactNode, useEffect, useRef, useState } from 'react'
import {
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, controlHeight, space } from './theme'

// Exported so the map can extend underneath and show through the rounded corners.
export const SHEET_RADIUS = 20
const HANDLE_TOP = 8
const HANDLE_HEIGHT = 4
const HANDLE_GAP = 16
const HANDLE_AREA = HANDLE_TOP + HANDLE_HEIGHT + HANDLE_GAP
const FLING_MS = 180
const SNAP_MS = 200

export type SheetSnap = 'peek' | 'half' | 'raised' | 'full'

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

function nearest(value: number, targets: number[]): number {
  return targets.reduce((best, target) =>
    Math.abs(target - value) < Math.abs(best - value) ? target : best,
  )
}

function shellStyle(paddingBottom: number) {
  return {
    backgroundColor: colors.paper,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    paddingHorizontal: space[24],
    paddingBottom,
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  }
}

function Handle() {
  return (
    <View
      style={{
        alignSelf: 'center',
        width: 40,
        height: HANDLE_HEIGHT,
        borderRadius: 2,
        marginBottom: HANDLE_GAP,
        backgroundColor: colors.hairline,
      }}
    />
  )
}

/**
 * Bottom sheet. Without `header` it is a static panel that sizes to its content.
 * With `header` it snaps between peek (handle + header only), half, and full.
 * Drag anywhere on the sheet to resize it. The body scrolls only while the sheet is at full
 * height and its content is taller than the space: at any other size dragging moves the
 * sheet. At full height, dragging down from the top of the content collapses it again.
 */
export function Sheet({
  header,
  footer,
  defaultSnap = 'half',
  snap,
  snapToken,
  children,
}: {
  header?: ReactNode
  // Stays fully visible at every snap. The sheet cannot collapse below the header plus this.
  footer?: ReactNode
  defaultSnap?: SheetSnap
  // Moves the sheet to this snap whenever `snap` or `snapToken` changes (not on every
  // render), so the user's own drags stick until the next change.
  snap?: SheetSnap
  snapToken?: string | number
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  const { height: windowHeight } = useWindowDimensions()
  // The snapping sheet sits directly above the tab bar, which already handles the
  // safe-area inset, so it only needs a small gap. The static sheet has no tab bar
  // below it and keeps the full inset.
  const bottomPad = header ? space[8] : Math.max(insets.bottom, space[16])
  const offset = useRef(new Animated.Value(8)).current
  // Measured so peek always includes the real header and footer.
  const [headerHeight, setHeaderHeight] = useState<number>(controlHeight)
  const [footerHeight, setFooterHeight] = useState(0)

  const chrome = HANDLE_AREA + headerHeight + footerHeight + bottomPad
  const snaps = {
    peek: chrome,
    half: Math.max(Math.round(windowHeight * 0.45), chrome),
    raised: Math.max(Math.round(windowHeight * 0.53), chrome),
    full: Math.round(windowHeight * 0.8),
  }
  const snapsRef = useRef(snaps)
  snapsRef.current = snaps

  const height = useRef(new Animated.Value(snaps[defaultSnap])).current
  const start = useRef(snaps[defaultSnap])

  // The body scrolls when the sheet is full height (or compressed by the keyboard) and content overflows.
  const [full, setFull] = useState(snaps[defaultSnap] >= snaps.full - 1)
  const [keyboardHeight, setKeyboardHeight] = useState(0)
  const [overflowing, setOverflowing] = useState(false)
  const scrolls = (full || keyboardHeight > 0) && overflowing
  const scrollsRef = useRef(false)
  scrollsRef.current = scrolls
  const scrollRef = useRef<ScrollViewInstance>(null)
  const scrollY = useRef(0)
  const viewportHeight = useRef(0)
  const contentHeight = useRef(0)

  function measure() {
    setOverflowing(contentHeight.current > viewportHeight.current + 1)
  }

  // `scrollAware` pans yield to the scrolling body, except for a downward drag from its top.
  function makePan(scrollAware: boolean) {
    const vertical = (dx: number, dy: number) => Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx)
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        vertical(gesture.dx, gesture.dy) && !(scrollAware && scrollsRef.current),
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        scrollAware &&
        scrollsRef.current &&
        vertical(gesture.dx, gesture.dy) &&
        gesture.dy > 0 &&
        scrollY.current <= 0,
      onPanResponderGrant: () => {
        height.stopAnimation((value) => {
          start.current = value
        })
      },
      onPanResponderMove: (_, gesture) => {
        const s = snapsRef.current
        height.setValue(clamp(start.current - gesture.dy, s.peek, s.full))
      },
      onPanResponderRelease: (_, gesture) => {
        const s = snapsRef.current
        const projected = clamp(start.current - gesture.dy - gesture.vy * FLING_MS, s.peek, s.full)
        Animated.timing(height, {
          toValue: nearest(projected, [s.peek, s.half, s.raised, s.full]),
          duration: SNAP_MS,
          useNativeDriver: false,
        }).start()
      },
    })
  }
  // The handle and header always drag the sheet; the rest of it defers to the body.
  const pan = useRef(makePan(true)).current
  const headerPan = useRef(makePan(false)).current

  useEffect(() => {
    const id = height.addListener(({ value }) => setFull(value >= snapsRef.current.full - 1))
    return () => height.removeListener(id)
  }, [height])

  useEffect(() => {
    if (full) return
    scrollY.current = 0
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [full])

  // biome-ignore lint/correctness/useExhaustiveDependencies: `snapToken` is a re-snap trigger
  useEffect(() => {
    if (!header || !snap) return
    Animated.timing(height, {
      toValue: snapsRef.current[snap],
      duration: SNAP_MS + 80,
      useNativeDriver: false,
    }).start()
    // Do not depend on `header`: send (and others) pass a new element every render,
    // which would keep re-snapping and block the user from dragging smaller.
  }, [height, snap, snapToken])

  // Keep fields reachable while the keyboard is up by fitting the sheet into the space
  // above the keyboard, then restoring the snap the user had before.
  const beforeKeyboard = useRef<number | null>(null)
  const snapping = header != null
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'
    const show = Keyboard.addListener(showEvent, (event) => {
      const nextKeyboard = event.endCoordinates.height
      setKeyboardHeight(nextKeyboard)
      if (!snapping) return
      if (beforeKeyboard.current == null) {
        height.stopAnimation((value) => {
          beforeKeyboard.current = value
        })
      }
      const s = snapsRef.current
      const maxWithKeyboard = Math.max(
        s.peek,
        Math.round(windowHeight - nextKeyboard - insets.top - space[16]),
      )
      Animated.timing(height, {
        toValue: Math.min(s.full, maxWithKeyboard),
        duration: SNAP_MS + 80,
        useNativeDriver: false,
      }).start()
    })
    const hide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0)
      if (!snapping) return
      const restore = beforeKeyboard.current
      beforeKeyboard.current = null
      if (restore == null) return
      const s = snapsRef.current
      Animated.timing(height, {
        toValue: nearest(restore, [s.peek, s.half, s.raised, s.full]),
        duration: SNAP_MS + 80,
        useNativeDriver: false,
      }).start()
    })
    return () => {
      show.remove()
      hide.remove()
    }
  }, [snapping, height, windowHeight, insets.top])

  useEffect(() => {
    // Not native-driven: this view also animates `height` on the JS thread, and
    // React Native cannot mix native and JS animated style props on one view.
    Animated.timing(offset, { toValue: 0, duration: 220, useNativeDriver: false }).start()
  }, [offset])

  if (!header) {
    const staticMaxHeight =
      keyboardHeight > 0
        ? Math.max(
            160,
            Math.round(windowHeight - keyboardHeight - insets.top - controlHeight - space[16]),
          )
        : Math.round(windowHeight * 0.8)
    return (
      <Animated.View
        style={[
          shellStyle(bottomPad),
          {
            paddingTop: space[8],
            maxHeight: staticMaxHeight,
            transform: [{ translateY: offset }],
          },
        ]}
      >
        <Handle />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          style={{ flexGrow: 0 }}
        >
          {children}
        </ScrollView>
        {footer ? <View style={{ paddingTop: space[16] }}>{footer}</View> : null}
      </Animated.View>
    )
  }

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[shellStyle(bottomPad), { height, transform: [{ translateY: offset }] }]}
    >
      <View style={{ paddingTop: HANDLE_TOP }} {...headerPan.panHandlers}>
        <Handle />
        <View onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
          {header}
        </View>
      </View>
      <View style={{ flex: 1, overflow: 'hidden', paddingTop: space[16] }}>
        <ScrollView
          ref={scrollRef}
          scrollEnabled={scrolls}
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          scrollEventThrottle={16}
          onScroll={(event) => {
            scrollY.current = event.nativeEvent.contentOffset.y
          }}
          onLayout={(event) => {
            viewportHeight.current = event.nativeEvent.layout.height
            measure()
          }}
          onContentSizeChange={(_, contentH) => {
            contentHeight.current = contentH
            measure()
          }}
          // Fills the space so a `flex: 1` child can still pin things to the bottom.
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {children}
        </ScrollView>
      </View>
      {footer ? (
        <View
          style={{ paddingTop: space[16] }}
          onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
        >
          {footer}
        </View>
      ) : null}
    </Animated.View>
  )
}
