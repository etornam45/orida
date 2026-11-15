import { useEffect, useRef } from 'react'
import { Platform, StyleProp, StyleSheet, ViewStyle } from 'react-native'
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps'
import { colors } from '@/theme'

export interface MapPoint {
  lat: number
  lng: number
}

export interface MapCanvasProps {
  center?: MapPoint
  marker?: MapPoint | null
  style?: StyleProp<ViewStyle>
  onPress?: (point: MapPoint) => void
  onCenterChange?: (lat: number, lng: number) => void
}

const DEFAULT_CENTER: MapPoint = { lat: 6.6885, lng: -1.6244 }

function regionFor(point: MapPoint, delta = 0.03): Region {
  return {
    latitude: point.lat,
    longitude: point.lng,
    latitudeDelta: delta,
    longitudeDelta: delta,
  }
}

export function MapCanvas({
  center = DEFAULT_CENTER,
  marker = null,
  style,
  onPress,
  onCenterChange,
}: MapCanvasProps) {
  const mapRef = useRef<MapView>(null)

  useEffect(() => {
    mapRef.current?.animateToRegion(regionFor(center), 250)
  }, [center.lat, center.lng])

  return (
    <MapView
      ref={mapRef}
      style={[StyleSheet.absoluteFill, style]}
      initialRegion={regionFor(center)}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      onPress={(event) => {
        const { latitude, longitude } = event.nativeEvent.coordinate
        onPress?.({ lat: latitude, lng: longitude })
      }}
      onRegionChangeComplete={(region) => {
        onCenterChange?.(region.latitude, region.longitude)
      }}
      toolbarEnabled={false}
    >
      {marker ? (
        <Marker
          coordinate={{ latitude: marker.lat, longitude: marker.lng }}
          pinColor={colors.mapPin}
        />
      ) : null}
    </MapView>
  )
}
