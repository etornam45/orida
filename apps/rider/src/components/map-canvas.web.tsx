import { useEffect, useRef } from 'react'
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native'
import { colors } from '@/theme'
import type { MapCanvasProps, MapPoint } from './map-canvas'

export function MapCanvas({
  center = { lat: 6.6885, lng: -1.6244 },
  marker = null,
  style,
  onPress,
  onCenterChange,
}: MapCanvasProps) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#E2E8F0' }, style]}>
      {/* Web fallback preview representation */}
    </View>
  )
}
