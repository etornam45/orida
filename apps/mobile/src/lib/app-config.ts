import Constants from 'expo-constants'

const DEFAULT_PRIVACY_URL = 'https://orida.app/privacy'
const DEFAULT_SUPPORT_EMAIL = 'support@orida.app'

type AppExtra = {
  privacyPolicyUrl?: string
  supportEmail?: string
}

function extra(): AppExtra {
  return (Constants.expoConfig?.extra ?? {}) as AppExtra
}

export function privacyPolicyUrl(): string {
  return extra().privacyPolicyUrl?.trim() || DEFAULT_PRIVACY_URL
}

export function supportEmail(): string {
  return extra().supportEmail?.trim() || DEFAULT_SUPPORT_EMAIL
}
