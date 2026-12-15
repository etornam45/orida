import * as Location from 'expo-location'
import * as TaskManager from 'expo-task-manager'
import { useLocationDenied } from './live'
import { type LocationSample, sendLocationOnce } from './realtime'

export const LOCATION_TASK = 'orida-location'

function sampleOf(location: Location.LocationObject): LocationSample | null {
  const accuracy = location.coords.accuracy
  if (accuracy != null && accuracy >= 100) return null
  return {
    lat: location.coords.latitude,
    lng: location.coords.longitude,
    acc: accuracy ?? undefined,
    spd: location.coords.speed ?? undefined,
    ts: location.timestamp,
  }
}

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error) return
  const locations = (data as { locations?: Location.LocationObject[] } | undefined)?.locations
  const latest = locations?.at(-1)
  if (!latest) return
  const sample = sampleOf(latest)
  if (!sample) return
  await sendLocationOnce(sample)
})

let watch: Location.LocationSubscription | null = null

export async function syncLocationSharing(active: boolean): Promise<void> {
  if (!active) {
    useLocationDenied.getState().setDenied(false)
    watch?.remove()
    watch = null
    const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)
    if (started) await Location.stopLocationUpdatesAsync(LOCATION_TASK)
    return
  }

  const foreground = await Location.requestForegroundPermissionsAsync()
  if (foreground.status !== 'granted') {
    useLocationDenied.getState().setDenied(true)
    return
  }
  useLocationDenied.getState().setDenied(false)

  const background = await Location.requestBackgroundPermissionsAsync()
  if (background.status === 'granted') {
    const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)
    if (!started) {
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: 15_000,
        distanceInterval: 25,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Orida',
          notificationBody: 'Sharing your location',
        },
      })
    }
  }

  if (!watch) {
    watch = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 25 },
      (location) => {
        const sample = sampleOf(location)
        if (sample) void sendLocationOnce(sample)
      },
    )
  }
}

const LOCATION_WAIT_MS = 8_000

/** Cached fix only — no fresh GPS wait. Used for presence toggles. */
export async function lastKnownPoint(): Promise<{ lat: number; lng: number } | null> {
  const permission = await Location.getForegroundPermissionsAsync()
  if (permission.status !== 'granted') return null
  const last = await Location.getLastKnownPositionAsync().catch(() => null)
  if (!last) return null
  return { lat: last.coords.latitude, lng: last.coords.longitude }
}

export async function currentPoint(): Promise<{ lat: number; lng: number } | null> {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (permission.status !== 'granted') return null

  // Prefer a cached fix so the send sheet does not sit idle waiting on GPS.
  const last = await Location.getLastKnownPositionAsync().catch(() => null)
  if (last) {
    return { lat: last.coords.latitude, lng: last.coords.longitude }
  }

  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('location-timeout')), LOCATION_WAIT_MS)
      }),
    ])
    return { lat: position.coords.latitude, lng: position.coords.longitude }
  } catch {
    return null
  }
}
