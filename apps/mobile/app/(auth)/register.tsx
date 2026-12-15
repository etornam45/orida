import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Redirect, router } from 'expo-router'
import { useEffect, useState } from 'react'
import { errorText, updateMe } from '@/lib/api'
import { queryKeys } from '@/lib/query'
import { useSession } from '@/lib/session'
import { useMe } from '@/lib/use-data'
import { Button, FormArt, Option, Screen, Stack, Text, TextField, toast } from '@/ui'
import { profile } from '@/ui/illustrations'

export default function RegisterScreen() {
  const session = useSession((state) => state.session)
  const me = useMe()
  const client = useQueryClient()
  const [name, setName] = useState(me.data?.fullName ?? '')
  const [language, setLanguage] = useState<'en' | 'tw'>(me.data?.language === 'tw' ? 'tw' : 'en')

  useEffect(() => {
    if (me.data?.language === 'tw' || me.data?.language === 'en') setLanguage(me.data.language)
  }, [me.data?.language])

  const save = useMutation({
    mutationFn: () => updateMe({ fullName: name.trim(), language }),
    onSuccess: async () => {
      toast.success('Profile saved')
      await client.invalidateQueries({ queryKey: queryKeys.me })
      router.replace('/')
    },
    onError: (cause) => toast.error(errorText(cause)),
  })

  if (!session) return <Redirect href="/(auth)/phone" />
  if (me.data?.fullName) return <Redirect href="/" />

  return (
    <Screen
      footer={
        <Button
          label="Continue"
          onPress={() => save.mutate()}
          disabled={name.trim().length < 2 || save.isPending}
        />
      }
    >
      <Stack space={32}>
        <FormArt xml={profile} />
        <Text variant="display">Your name</Text>
        <TextField
          label="Full name"
          value={name}
          onChangeText={setName}
          placeholder="Benjamin Etornam"
          autoComplete="name"
          textContentType="name"
        />
        <Stack space={8}>
          <Option
            label="English"
            detail="Messages in English"
            selected={language === 'en'}
            onPress={() => setLanguage('en')}
          />
          <Option
            label="Twi"
            detail="Messages in Twi"
            selected={language === 'tw'}
            onPress={() => setLanguage('tw')}
          />
        </Stack>
      </Stack>
    </Screen>
  )
}
