import type { ConfigContext, ExpoConfig } from 'expo/config'

// app.json holds the static store fields. This file only injects secrets that cannot live in JSON.
export default ({ config }: ConfigContext): ExpoConfig => {
  const next: ExpoConfig = {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        googleMaps: {
          apiKey: process.env.GOOGLE_MAPS_API_KEY ?? config.android?.config?.googleMaps?.apiKey ?? '',
        },
      },
    },
  }
  return next
}
