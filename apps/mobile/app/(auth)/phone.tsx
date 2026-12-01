import { normalizePhone, PhoneError } from '@orida/shared'
import { useMutation } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { errorText, requestOtp } from '@/lib/api'
import { Button, Hero, Screen, Stack, TextField } from '@/ui'

export default function PhoneScreen() {
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (value: string) => requestOtp(value),
    onSuccess: (_result, value) => {
      router.push({ pathname: '/(auth)/otp', params: { phone: value } })
    },
    onError: (cause) => setError(errorText(cause)),
  })

  function submit() {
    setError(null)
    try {
      const normalized = normalizePhone(phone)
      mutation.mutate(normalized)
    } catch (cause) {
      setError(cause instanceof PhoneError ? cause.message : 'Enter a valid Ghana phone number')
    }
  }

  return (
    <Screen footer={<Button label="Continue" onPress={submit} disabled={mutation.isPending} />}>
      <Stack space={32}>
        <Hero
          icon="bike"
          title="Ride with Orida"
          subtitle="Enter your phone number to get started"
        />
        <TextField
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="024 000 0000"
          error={error}
        />
      </Stack>
    </Screen>
  )
}
