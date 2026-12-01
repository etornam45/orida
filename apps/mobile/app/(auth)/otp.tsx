import { useMutation } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { errorText, requestOtp, verifyOtp } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Button, Hero, Screen, Stack, TextField } from '@/ui'

export default function OtpScreen() {
  const params = useLocalSearchParams<{ phone?: string }>()
  const phone = params.phone ?? ''
  const setSession = useSession((state) => state.setSession)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const verify = useMutation({
    mutationFn: () => verifyOtp(phone, code.trim()),
    onSuccess: (session) => {
      setSession(session)
      router.replace(session.user.fullName ? '/' : '/(auth)/register')
    },
    onError: (cause) => setError(errorText(cause)),
  })
  const resend = useMutation({
    mutationFn: () => requestOtp(phone),
    onError: (cause) => setError(errorText(cause)),
  })

  return (
    <Screen
      back
      footer={
        <Button
          label="Verify"
          onPress={() => verify.mutate()}
          disabled={code.trim().length !== 6 || verify.isPending}
        />
      }
    >
      <Stack space={24}>
        <Hero
          icon="check"
          title="Enter the code"
          subtitle={phone ? `Sent to ${phone}` : 'Check your messages'}
        />
        <TextField
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
          placeholder="000000"
          error={error}
        />
        <Button
          label="Resend code"
          variant="quiet"
          onPress={() => resend.mutate()}
          disabled={resend.isPending}
        />
      </Stack>
    </Screen>
  )
}
