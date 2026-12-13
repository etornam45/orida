import type { ConfigContext, ExpoConfig } from 'expo/config'

// app.json holds the static store fields. Keep this file so Expo can load config from TypeScript.
export default ({ config }: ConfigContext): ExpoConfig => config as ExpoConfig
