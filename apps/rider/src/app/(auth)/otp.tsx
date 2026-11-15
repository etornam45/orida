import { normalizePhone, PhoneError } from '@orida/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/button'
import { TextField } from '@/components/text-field'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

type Step = 'phone' | 'code'

export default function SignInScreen() {
  const router = useRouter()
  const { client, persistSession } = useAuth()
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
    setCode('')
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
      setError(errorMessage(result, 'Could not verify that code.'))
      return
    }

    await persistSession(result.data)
    router.replace('/(app)/home')
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Text style={styles.markText}>O</Text>
            </View>
            <Text style={styles.wordmark}>Orida</Text>
          </View>

          <View style={styles.hero}>
            <Text style={type.title}>
              {step === 'phone' ? 'Send it across Kumasi.' : 'Enter your code.'}
            </Text>
            <Text style={styles.subtitle}>
              {step === 'phone'
                ? 'Sign in with your phone number to set a pickup and get a delivery quote.'
                : `We sent a 6-digit code to ${normalizedPhone}.`}
            </Text>
          </View>

          {step === 'phone' ? (
            <View style={styles.form}>
              <TextField
                label="Phone number"
                value={phone}
                onChangeText={setPhone}
                placeholder="024 123 4567"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="done"
                onSubmitEditing={requestCode}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Button title="Send code" onPress={requestCode} loading={busy} />
            </View>
          ) : (
            <View style={styles.form}>
              <TextField
                label="6-digit code"
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                style={styles.codeInput}
                onSubmitEditing={verifyCode}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Button
                title="Verify and continue"
                onPress={verifyCode}
                loading={busy}
                disabled={code.length !== 6}
              />
              <View style={styles.secondaryRow}>
                <Pressable onPress={() => setStep('phone')} disabled={busy}>
                  <Text style={styles.link}>Change number</Text>
                </Pressable>
                <Pressable onPress={requestCode} disabled={busy}>
                  <Text style={styles.link}>Send a new code</Text>
                </Pressable>
              </View>
              {__DEV__ ? (
                <Text style={styles.devHint}>
                  In development the code is printed in the API terminal.
                </Text>
              ) : null}
            </View>
          )}

          <View style={styles.footer}>
            <Text style={type.small}>Deliveries around Kumasi, Ghana.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.xxl,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  markText: { color: colors.primaryText, fontSize: 20, fontWeight: '800' },
  wordmark: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  hero: { gap: spacing.md, marginTop: spacing.xl },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.textMuted },
  form: { gap: spacing.lg },
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center', fontWeight: '700' },
  error: { color: colors.danger, fontSize: 14 },
  secondaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm },
  link: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  devHint: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  footer: { marginTop: 'auto', alignItems: 'center' },
})
