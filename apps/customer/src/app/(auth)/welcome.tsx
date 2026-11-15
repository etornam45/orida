import { normalizePhone, PhoneError } from '@orida/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/lib/auth'
import { errorMessage } from '@/lib/api'
import {
  useTheme,
  Text,
  Button,
  PhoneField,
  Banner,
} from '@orida/ui'

export default function WelcomeScreen() {
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const requestCode = async () => {
    setError(null)

    let e164: string
    try {
      e164 = normalizePhone(phone)
    } catch (phoneError) {
      setError(phoneError instanceof PhoneError ? phoneError.message : 'Enter a valid phone number')
      return
    }

    setBusy(true)
    const result = await client.v1.auth.otp.request.post({ phone: e164 })
    setBusy(false)

    if (!result.data) {
      setError(errorMessage(result, 'Could not send the verification code. Try again.'))
      return
    }

    router.push({
      pathname: '/(auth)/otp',
      params: { phone: e164 },
    })
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={[styles.container, { padding: space[6], gap: space[6] }]} keyboardShouldPersistTaps="handled">
          {/* Logo & Brand Mark */}
          <View style={styles.brandRow}>
            <View style={[styles.mark, { backgroundColor: colors.brand, borderRadius: radius.full }]}>
              <Text variant="title" color={colors.textInverse}>O</Text>
            </View>
            <Text variant="title" color={colors.text}>Orida</Text>
          </View>

          {/* Hero */}
          <View style={{ gap: space[2], marginTop: space[4] }}>
            <Text variant="display" color={colors.text}>
              Send it across Kumasi.
            </Text>
            <Text variant="body" color={colors.textMuted} style={{ lineHeight: 24 }}>
              Enter your phone number to find nearby riders, propose your price, and track deliveries live.
            </Text>
          </View>

          {/* Form */}
          <View style={{ gap: space[4] }}>
            <PhoneField
              label="Phone number"
              value={phone}
              onChangeText={(t) => {
                setPhone(t)
                setError(null)
              }}
              placeholder="024 123 4567"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={requestCode}
            />

            {error ? (
              <Banner tone="danger" message={error} />
            ) : null}

            <Button
              title="Continue"
              variant="primary"
              size="lg"
              loading={busy}
              disabled={phone.length < 9}
              onPress={requestCode}
            />
          </View>

          <View style={styles.footer}>
            <Text variant="small" color={colors.textMuted}>
              Deliveries around Greater Kumasi, Ghana.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { alignItems: 'center', marginTop: 32 },
})
