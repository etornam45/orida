import * as ImagePicker from 'expo-image-picker'

export interface Photo {
  uri: string
  contentType: 'image/jpeg' | 'image/png'
}

export async function takePhoto(): Promise<Photo | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync()
  if (!permission.granted) return null
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.6,
  })
  if (result.canceled) return null
  const asset = result.assets[0]
  if (!asset) return null
  return {
    uri: asset.uri,
    contentType: asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
  }
}

// Picks an existing image from the photo library; needs no camera.
export async function pickPhoto(): Promise<Photo | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.6,
  })
  if (result.canceled) return null
  const asset = result.assets[0]
  if (!asset) return null
  return {
    uri: asset.uri,
    contentType: asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
  }
}

/**
 * Where proof photos and documents come from. Dev builds (simulators, devices without a
 * usable camera) use the photo library; release builds use the camera.
 */
export function getPhoto(): Promise<Photo | null> {
  return __DEV__ ? pickPhoto() : takePhoto()
}
