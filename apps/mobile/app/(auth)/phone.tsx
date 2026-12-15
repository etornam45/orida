import { normalizePhone, PhoneError } from '@orida/shared'
import { useMutation } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { errorText, formatRetry, rateLimitSeconds, requestOtp } from '@/lib/api'
import { Button, FormArt, Screen, Stack, Text, TextField, toast } from '@/ui'
import { smartphone } from '@/ui/illustrations'

export default function PhoneScreen() {
  const [phone, setPhone] = useState('')
  const [retryAt, setRetryAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const secondsLeft = retryAt == null ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000))

  useEffect(() => {
    if (retryAt == null) return
    const id = setInterval(() => {
      const next = Date.now()
      if (next >= retryAt) {
        setRetryAt(null)
        setNow(next)
        return
      }
      setNow(next)
    }, 1000)
    return () => clearInterval(id)
  }, [retryAt])

  const mutation = useMutation({
    mutationFn: (value: string) => requestOtp(value),
    onSuccess: (_result, value) => {
      router.push({ pathname: '/(auth)/otp', params: { phone: value } })
    },
    onError: (cause) => {
      const seconds = rateLimitSeconds(cause)
      if (seconds == null) {
        setRetryAt(null)
        toast.error(errorText(cause))
        return
      }
      setNow(Date.now())
      setRetryAt(Date.now() + seconds * 1000)
      toast.info(`You can request another code in ${formatRetry(seconds)}.`)
    },
  })

  function submit() {
    try {
      const normalized = normalizePhone(phone)
      mutation.mutate(normalized)
    } catch (cause) {
      toast.error(cause instanceof PhoneError ? cause.message : 'Enter a valid Ghana phone number')
    }
  }

  return (
    <Screen
      footer={
        <Button
          label="Continue"
          onPress={submit}
          disabled={mutation.isPending || secondsLeft > 0}
        />
      }
    >
      <Stack space={32}>
        <FormArt xml={smartphone} height={216} />
        <Text variant="display">Your number</Text>
        <TextField
          label="Mobile number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="024 000 0000"
        />
      </Stack>
    </Screen>
  )
}
