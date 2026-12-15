import { router } from 'expo-router'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Mapbox, mapboxReady } from '@/lib/mapbox'
import { useMe } from '@/lib/use-data'
import { Avatar, portraitUri } from './avatar'
import { type DuotoneName, Icon, IconDuotone } from './icon'
import { Ripples } from './ripples'
import { SHEET_RADIUS, Sheet, type SheetSnap } from './sheet'
import { useShellInset } from './shell-inset'
import { Text } from './text'
import { borderWidth, colors, controlHeight, iconSize, space } from './theme'

const STEM = 16
const TIP = 6
const BADGE = space[8] + iconSize + space[8]
const LIFT = 8
const MARKER_STEM = 8
// Dims the map while the search animation plays.
const RIPPLE_SIZE = 260
const SCRIM = 'rgba(20, 20, 20, 0.55)'
// Anchor at the tip's center so the leg points at the coordinate.
const MARKER_HEIGHT = BADGE + MARKER_STEM + TIP
const MARKER_ANCHOR_Y = (BADGE + MARKER_STEM + TIP / 2) / MARKER_HEIGHT
const DEFAULT_ZOOM = 15
const STREET_STYLE = 'mapbox://styles/mapbox/streets-v12'

type CameraHandle = {
  setCamera: (config: {
    centerCoordinate?: [number, number]
    zoomLevel?: number
    animationDuration?: number
    animationMode?: 'flyTo' | 'easeTo' | 'linearTo' | 'moveTo'
  }) => void
  fitBounds: (
    ne: [number, number],
    sw: [number, number],
    paddingConfig?: number | number[],
    animationDuration?: number,
  ) => void
}

export interface MapPoint {
  lat: number
  lng: number
}

function toCoord(point: MapPoint): [number, number] {
  return [point.lng, point.lat]
}

function samePoint(a: MapPoint, b: MapPoint): boolean {
  return Math.abs(a.lat - b.lat) < 0.00001 && Math.abs(a.lng - b.lng) < 0.00001
}

function boundsFor(points: MapPoint[]): { ne: [number, number]; sw: [number, number] } {
  let minLat = points[0]!.lat
  let maxLat = points[0]!.lat
  let minLng = points[0]!.lng
  let maxLng = points[0]!.lng
  for (const point of points) {
    minLat = Math.min(minLat, point.lat)
    maxLat = Math.max(maxLat, point.lat)
    minLng = Math.min(minLng, point.lng)
    maxLng = Math.max(maxLng, point.lng)
  }
  return {
    ne: [maxLng, maxLat],
    sw: [minLng, minLat],
  }
}

export function MapScreen({
  title,
  back,
  onBack,
  profile,
  action,
  center,
  onCenter,
  onUserMove,
  onUserDragStart,
  pin = false,
  pinIcon = 'packageOpen',
  markers = [],
  sheet,
  sheetHeader,
  sheetFooter,
  sheetKey,
  sheetSnap,
  sheetSnapToken,
  overlay,
  pulse = false,
  fit,
}: {
  title?: string
  back?: boolean
  onBack?: () => void
  profile?: boolean
  action?: ReactNode
  center: MapPoint
  onCenter?: (point: MapPoint) => void
  // Called with the new center only when the user dragged the map, not for programmatic moves.
  onUserMove?: (point: MapPoint) => void
  // Fired once when the user starts dragging the map (so pending pin lookups can be cancelled).
  onUserDragStart?: () => void
  pin?: boolean
  pinIcon?: DuotoneName
  // Every marker uses the standard badge-and-stem look, so an icon is required.
  markers?: { id: string; point: MapPoint; icon: DuotoneName }[]
  sheet: ReactNode
  // When set, the sheet is draggable: it snaps between peek (this header only), half, and full.
  sheetHeader?: ReactNode
  // Pinned to the bottom of the draggable sheet so it stays visible at every snap.
  sheetFooter?: ReactNode
  // Changing this remounts the sheet so it reopens at its default snap.
  sheetKey?: string
  // Controlled snap for the draggable sheet; re-applied whenever `sheetSnapToken` changes.
  sheetSnap?: SheetSnap
  sheetSnapToken?: string | number
  // Floats over the map, directly above the sheet (e.g. incoming offers). Scrolls if tall.
  overlay?: ReactNode
  // Searching animation, centered in the clear area between the top buttons and the sheet.
  pulse?: boolean
  // Keeps these points framed on screen, clear of the top buttons, the sheet and the overlay.
  // While set, `center` no longer moves the map.
  fit?: MapPoint[]
}) {
  const insets = useSafeAreaInsets()
  const shellInset = useShellInset()
  const camera = useRef<CameraHandle | null>(null)
  const held = useRef(center)
  const lift = useRef(new Animated.Value(0)).current
  const raised = useRef(false)
  const dragged = useRef(false)
  const scrim = useRef(new Animated.Value(0)).current
  const { height: windowHeight } = useWindowDimensions()
  const [mapHeight, setMapHeight] = useState(windowHeight)
  const [mapReady, setMapReady] = useState(false)
  const [overlayHeight, setOverlayHeight] = useState(0)
  const fitting = Boolean(fit && fit.length >= 2)
  const defaultCenter = useMemo(() => toCoord(center), [])

  useEffect(() => {
    if (samePoint(held.current, center)) return
    held.current = center
    if (fitting) return
    camera.current?.setCamera({
      centerCoordinate: toCoord(center),
      zoomLevel: DEFAULT_ZOOM,
      animationDuration: 250,
      animationMode: 'easeTo',
    })
  }, [center, fitting])

  useEffect(() => {
    Animated.timing(scrim, {
      toValue: pulse ? 1 : 0,
      duration: pulse ? 400 : 250,
      useNativeDriver: true,
    }).start()
  }, [pulse, scrim])

  function raisePin() {
    if (raised.current) return
    raised.current = true
    Animated.timing(lift, { toValue: -LIFT, duration: 160, useNativeDriver: true }).start()
  }

  function settlePin() {
    raised.current = false
    Animated.timing(lift, { toValue: 0, duration: 180, useNativeDriver: true }).start()
  }

  const showBack = Boolean(back || onBack)
  // Space the floating overlay must leave clear at the top for the corner buttons.
  const topBar = (shellInset ? space[8] : insets.top) + controlHeight

  const fitKey = fit?.map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join('|')
  const fitBottom = overlay
    ? overlayHeight + space[16] * 2 + SHEET_RADIUS
    : space[48] + SHEET_RADIUS
  // biome-ignore lint/correctness/useExhaustiveDependencies: `fitKey` stands in for `fit`
  useEffect(() => {
    if (!fit || fit.length < 2 || !mapReady) return
    // Debounced: the map resizes while the sheet snaps and the overlay grows.
    const timer = setTimeout(() => {
      const { ne, sw } = boundsFor(fit)
      camera.current?.fitBounds(ne, sw, [topBar + space[48], space[48], fitBottom, space[48]], 350)
    }, 350)
    return () => clearTimeout(timer)
  }, [fitKey, mapReady, mapHeight, fitBottom, topBar])

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View
        style={{ flex: 1, marginBottom: -SHEET_RADIUS }}
        onLayout={(event) => setMapHeight(event.nativeEvent.layout.height)}
      >
        {mapboxReady && Mapbox ? (
          <Mapbox.MapView
            style={{ flex: 1 }}
            styleURL={STREET_STYLE}
            compassEnabled={false}
            scaleBarEnabled={false}
            logoEnabled={false}
            attributionEnabled={false}
            logoPosition={{ bottom: fitBottom + space[4], left: space[8] }}
            attributionPosition={{ bottom: fitBottom + space[8], right: space[8] }}
            onDidFinishLoadingMap={() => setMapReady(true)}
            onCameraChanged={(state) => {
              if (!state.gestures.isGestureActive) return
              if (!dragged.current) onUserDragStart?.()
              dragged.current = true
              if (pin) raisePin()
            }}
            onMapIdle={(state) => {
              if (pin) settlePin()
              const coords = state.properties.center
              const lng = coords?.[0]
              const lat = coords?.[1]
              if (typeof lat !== 'number' || typeof lng !== 'number') return
              const next = { lat, lng }
              const byUser = dragged.current
              dragged.current = false
              held.current = next
              onCenter?.(next)
              if (byUser) onUserMove?.(next)
            }}
          >
            <Mapbox.Camera
              ref={camera as never}
              defaultSettings={{
                centerCoordinate: defaultCenter,
                zoomLevel: DEFAULT_ZOOM,
              }}
            />
            <Mapbox.LocationPuck puckBearingEnabled puckBearing="heading" />
            {markers.map((marker) => (
              <BadgeMarker key={`${marker.id}-${marker.icon}`} marker={marker} />
            ))}
          </Mapbox.MapView>
        ) : (
          <View style={{ flex: 1, backgroundColor: colors.hairline }} />
        )}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: SCRIM,
            opacity: scrim,
          }}
        />
        {pulse ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: topBar,
              bottom: fitBottom,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ripples size={RIPPLE_SIZE} color={colors.white} />
          </View>
        ) : null}
        {pin ? <PinMarker lift={lift} icon={pinIcon} /> : null}
        {overlay ? (
          <View
            pointerEvents="box-none"
            onLayout={(event) => setOverlayHeight(event.nativeEvent.layout.height)}
            style={{
              position: 'absolute',
              left: space[16],
              right: space[16],
              bottom: space[16] + SHEET_RADIUS,
            }}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: Math.max(0, mapHeight - topBar - space[48] - SHEET_RADIUS) }}
              contentContainerStyle={{ gap: space[8] }}
            >
              {overlay}
            </ScrollView>
          </View>
        ) : null}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: shellInset ? space[8] : insets.top,
            left: space[24],
            right: space[24],
            height: controlHeight,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <View style={{ width: controlHeight, height: controlHeight }}>
            {showBack ? (
              <CornerButton
                label="Back"
                onPress={() => {
                  if (onBack) onBack()
                  else if (router.canGoBack()) router.back()
                  else router.replace('/(send)')
                }}
              >
                <Icon name="arrowLeft" />
              </CornerButton>
            ) : null}
          </View>
          <View pointerEvents="none" style={{ flex: 1 }}>
            {title ? (
              <Text
                variant="title"
                align="center"
                numberOfLines={1}
                style={{ fontSize: 24, lineHeight: 28, fontWeight: '700' }}
              >
                {title}
              </Text>
            ) : null}
          </View>
          <View
            style={{
              width: controlHeight,
              height: controlHeight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {profile ? <ProfileButton /> : action}
          </View>
        </View>
      </View>
      <Sheet
        key={sheetKey}
        header={sheetHeader}
        footer={sheetFooter}
        defaultSnap={sheetSnap}
        snap={sheetSnap}
        snapToken={sheetSnapToken}
      >
        {sheet}
      </Sheet>
    </KeyboardAvoidingView>
  )
}

function ProfileButton() {
  const me = useMe()
  const name = me.data?.fullName
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Profile"
      onPress={() => router.push('/(send)/profile')}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth,
        borderColor: colors.primary,
        backgroundColor: colors.white,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Avatar name={name} uri={portraitUri(name)} size={36} />
    </Pressable>
  )
}

function CornerButton({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: ReactNode
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: controlHeight,
        height: controlHeight,
        borderRadius: controlHeight / 2,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: colors.white,
        borderWidth,
        borderColor: colors.hairline,
      }}
    >
      {children}
    </Pressable>
  )
}

function BadgeMarker({ marker }: { marker: { id: string; point: MapPoint; icon: DuotoneName } }) {
  if (!Mapbox) return null
  return (
    <Mapbox.MarkerView
      id={marker.id}
      coordinate={toCoord(marker.point)}
      anchor={{ x: 0.5, y: MARKER_ANCHOR_Y }}
      allowOverlap
    >
      <View collapsable={false} style={{ alignItems: 'center', height: MARKER_HEIGHT }}>
        <PackageBadge icon={marker.icon} />
        <View style={{ width: 2, height: MARKER_STEM, backgroundColor: colors.primary }} />
        <View
          style={{
            width: TIP,
            height: TIP,
            borderRadius: TIP / 2,
            backgroundColor: colors.primary,
          }}
        />
      </View>
    </Mapbox.MarkerView>
  )
}

function PackageBadge({ icon }: { icon: DuotoneName }) {
  return (
    <View
      collapsable={false}
      style={{
        width: BADGE,
        height: BADGE,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.white,
        borderRadius: BADGE / 2,
        borderWidth: 2,
        borderColor: colors.primary,
        overflow: 'hidden',
      }}
    >
      <IconDuotone name={icon} color={colors.primary} size={iconSize} />
    </View>
  )
}

function PinMarker({ lift, icon }: { lift: Animated.Value; icon: DuotoneName }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
    >
      <View style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 0 }}>
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: 'center',
            transform: [{ translateY: lift }],
          }}
        >
          <PackageBadge icon={icon} />
          <View style={{ width: 2, height: STEM, backgroundColor: colors.primary }} />
        </Animated.View>
        <View
          style={{
            position: 'absolute',
            left: '50%',
            marginLeft: -(TIP / 2),
            top: -(TIP / 2),
            width: TIP,
            height: TIP,
            borderRadius: TIP / 2,
            backgroundColor: colors.primary,
          }}
        />
      </View>
    </View>
  )
}
