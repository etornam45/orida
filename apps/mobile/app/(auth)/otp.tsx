import { useMutation } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { errorText, formatRetry, rateLimitSeconds, requestOtp, verifyOtp } from '@/lib/api'
import { useSession } from '@/lib/session'
import {
  Button,
  borderWidth,
  colors,
  FormArt,
  radius,
  Screen,
  Stack,
  space,
  Text,
  toast,
} from '@/ui'
import { code as codeArt } from '@/ui/illustrations'

const CODE_LENGTH = 6

function CodeBoxes({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <View style={{ gap: space[8] }}>
      <Text variant="caption" tone="muted" style={{ fontWeight: '500' }}>
        6-digit code
      </Text>
      <View style={{ height: 56 }}>
        <View style={{ flexDirection: 'row', gap: space[8] }}>
          {Array.from({ length: CODE_LENGTH }, (_, index) => {
            const filled = value.length > index
            const current = value.length === index
            return (
              <View
                key={index}
                style={{
                  flex: 1,
                  height: 56,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth,
                  borderRadius: radius,
                  borderColor: current || filled ? colors.primary : colors.hairline,
                  backgroundColor: colors.white,
                }}
              >
                <Text variant="title">{value[index] ?? ''}</Text>
              </View>
            )
          })}
        </View>
        <TextInput
          value={value}
          onChangeText={(next) => onChange(next.replace(/\D/g, '').slice(0, CODE_LENGTH))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={CODE_LENGTH}
          autoFocus
          caretHidden
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0 }}
        />
      </View>
    </View>
  )
}

export default function OtpScreen() {
  const params = useLocalSearchParams<{ phone?: string }>()
  const phone = params.phone ?? ''
  const setSession = useSession((state) => state.setSession)
  const [code, setCode] = useState('')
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
  const verify = useMutation({
    mutationFn: () => verifyOtp(phone, code.trim()),
    onSuccess: (session) => {
      setSession(session)
      router.replace(session.user.fullName ? '/' : '/(auth)/register')
    },
    onError: (cause) => toast.error(errorText(cause)),
  })
  const resend = useMutation({
    mutationFn: () => requestOtp(phone, { resend: true }),
    onSuccess: () => {
      setRetryAt(null)
      toast.success('New code sent')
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
      toast.info(`Resend code in ${formatRetry(seconds)}`)
    },
  })

  return (
    <Screen
      back
      footer={
        <Button
          label="Verify"
          onPress={() => verify.mutate()}
          disabled={code.trim().length !== CODE_LENGTH || verify.isPending}
        />
      }
    >
      <Stack space={32}>
        <FormArt xml={codeArt} />
        <Text variant="display">{phone ? `Code sent to ${phone}` : 'Enter the code'}</Text>
        <CodeBoxes value={code} onChange={setCode} />
        <Pressable
          accessibilityRole="button"
          onPress={() => resend.mutate()}
          disabled={resend.isPending || secondsLeft > 0}
          hitSlop={8}
        >
          <Text tone={resend.isPending || secondsLeft > 0 ? 'muted' : 'primary'}>
            {resend.isPending
              ? 'Sending a new code…'
              : secondsLeft > 0
                ? `Resend code in ${formatRetry(secondsLeft)}`
                : 'Resend code'}
          </Text>
        </Pressable>
      </Stack>
    </Screen>
  )
}
