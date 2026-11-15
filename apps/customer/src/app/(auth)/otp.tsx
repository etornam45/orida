import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
  Field,
  Banner,
} from '@orida/ui'

export default function OtpScreen() {
  const router = useRouter()
  const { phone } = useLocalSearchParams<{ phone: string }>()
  const { client, persistSession } = useAuth()
  const { colors, space } = useTheme()

  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [timer, setTimer] = useState(30)

  useEffect(() => {
    if (timer <= 0) return
    const id = setInterval(() => setTimer((t) => t - 1), 1000)
    return () => clearInterval(id)
  }, [timer])

  const verifyCode = async () => {
    if (!phone) return
    setError(null)
    setBusy(true)
    const result = await client.v1.auth.otp.verify.post({
      phone,
      code: code.trim(),
    })
    setBusy(false)

    if (!result.data) {
      setError(errorMessage(result, 'Invalid verification code. Please try again.'))
      return
    }

    await persistSession(result.data)
    router.replace('/(tabs)')
  }

  const resendCode = async () => {
    if (!phone || timer > 0) return
    setError(null)
    setBusy(true)
    await client.v1.auth.otp.request.post({ phone })
    setBusy(false)
    setTimer(30)
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={[styles.container, { padding: space[6], gap: space[6] }]}>
          <Pressable onPress={() => router.back()} style={{ alignSelf: 'flex-start' }}>
            <Text variant="button" color={colors.brand}>← Back</Text>
          </Pressable>

          <View style={{ gap: space[2] }}>
            <Text variant="display" color={colors.text}>Enter your code</Text>
            <Text variant="body" color={colors.textMuted}>
              We sent a 6-digit code to {phone}.
            </Text>
          </View>

          <View style={{ gap: space[4] }}>
            <Field
              label="6-Digit Verification Code"
              value={code}
              onChangeText={(t) => {
                setCode(t.replace(/\D/g, '').slice(0, 6))
                setError(null)
              }}
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
              style={styles.codeInput}
              onSubmitEditing={verifyCode}
            />

            {error ? <Banner tone="danger" message={error} /> : null}

            <Button
              title="Verify & Continue"
              variant="primary"
              size="lg"
              loading={busy}
              disabled={code.length !== 6}
              onPress={verifyCode}
            />

            <View style={styles.resendRow}>
              {timer > 0 ? (
                <Text variant="small" color={colors.textMuted}>
                  Resend code in {timer}s
                </Text>
              ) : (
                <Pressable onPress={resendCode}>
                  <Text variant="small" color={colors.brand} style={{ fontWeight: '700' }}>
                    Resend verification code
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { flexGrow: 1 },
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center', fontWeight: '800' },
  resendRow: { alignItems: 'center', marginTop: 12 },
})
