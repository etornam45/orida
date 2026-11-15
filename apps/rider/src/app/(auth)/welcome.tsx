import { normalizePhone, PhoneError } from '@orida/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  useTheme,
  Text,
  Button,
  PhoneField,
  Field,
  Banner,
  Screen,
} from '@orida/ui'

type Step = 'phone' | 'code'

export default function RiderSignInScreen() {
  const router = useRouter()
  const { client, persistSession } = useAuth()
  const { colors, space, radius } = useTheme()
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [normalizedPhone, setNormalizedPhone] = useState('')
  const [code, setCode] = useState('')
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
      setError(errorMessage(result, 'Could not send the code. Try again.'))
      return
    }

    setNormalizedPhone(e164)
    setStep('code')
  }

  const verifyCode = async () => {
    setError(null)
    setBusy(true)

    const result = await client.v1.auth.otp.verify.post({
      phone: normalizedPhone,
      code: code.trim(),
    })
    setBusy(false)

    if (!result.data) {
      setError(errorMessage(result, 'Invalid verification code.'))
      return
    }

    await persistSession(result.data)
    router.replace('/(tabs)')
  }

  return (
    <Screen edges={['top', 'bottom']} backgroundColor={colors.bg}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.container,
            { padding: space[6], gap: space[6] },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <View style={[styles.mark, { backgroundColor: colors.brand, borderRadius: radius.full }]}>
              <Text variant="title" color={colors.textInverse}>O</Text>
            </View>
            <Text variant="title" color={colors.text}>Orida Rider</Text>
          </View>

          {step === 'phone' ? (
            <View style={{ gap: space[4], marginTop: space[2] }}>
              <View style={{ gap: space[2] }}>
                <Text variant="display" color={colors.text}>Earn on every errand.</Text>
                <Text variant="body" color={colors.textMuted} style={{ lineHeight: 24 }}>
                  Dispatch and deliver parcels across Greater Kumasi. Sign in or register with your phone number.
                </Text>
              </View>

              <View style={{ gap: space[4], marginTop: space[2] }}>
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

                {error ? <Banner tone="danger" message={error} /> : null}

                <Button
                  title="Continue"
                  variant="primary"
                  size="lg"
                  loading={busy}
                  disabled={phone.length < 9}
                  onPress={requestCode}
                />
              </View>
            </View>
          ) : (
            <View style={{ gap: space[4], marginTop: space[2] }}>
              <View style={{ gap: space[2] }}>
                <Text variant="display" color={colors.text}>Enter verification code</Text>
                <Text variant="body" color={colors.textMuted}>
                  Sent via SMS to {normalizedPhone}
                </Text>
              </View>

              <View style={{ gap: space[4], marginTop: space[2] }}>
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
                  title="Verify & Enter Hub"
                  variant="primary"
                  size="lg"
                  loading={busy}
                  disabled={code.length !== 6}
                  onPress={verifyCode}
                />

                <View style={styles.secondaryRow}>
                  <Pressable onPress={() => setStep('phone')} disabled={busy}>
                    <Text variant="small" color={colors.brand} style={{ fontWeight: '600' }}>
                      Change number
                    </Text>
                  </Pressable>
                  <Pressable onPress={requestCode} disabled={busy}>
                    <Text variant="small" color={colors.brand} style={{ fontWeight: '600' }}>
                      Resend code
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}

          <View style={styles.footer}>
            <Text variant="small" color={colors.textMuted}>
              Kumasi Rider Network · Orida Logistics
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center', fontWeight: '800' },
  secondaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 },
  footer: { alignItems: 'center', marginTop: 32 },
})
