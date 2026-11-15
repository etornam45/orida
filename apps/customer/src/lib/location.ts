import * as Location from 'expo-location'

export async function getCurrentLocation(): Promise<{ lat: number; lng: number }> {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (!permission.granted) {
    throw new Error('Location permission is needed to use your current position.')
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  })

  return { lat: position.coords.latitude, lng: position.coords.longitude }
}
