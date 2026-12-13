type MapboxModule = typeof import('@rnmapbox/maps').default

const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN

let Mapbox: MapboxModule | null = null
let mapboxReady = false

try {
  // Native module is missing in Expo Go; keep the rest of the app loadable there.
  Mapbox = require('@rnmapbox/maps').default as MapboxModule
  if (token && Mapbox) {
    Mapbox.setAccessToken(token)
    mapboxReady = true
  }
} catch {
  Mapbox = null
  mapboxReady = false
}

export { Mapbox, mapboxReady }
