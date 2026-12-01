import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Redirect, router } from 'expo-router'
import { useEffect, useState } from 'react'
import { errorText, updateMe } from '@/lib/api'
import { queryKeys } from '@/lib/query'
import { useSession } from '@/lib/session'
import { useMe } from '@/lib/use-data'
import { Button, Hero, ListRow, Screen, Stack, TextField } from '@/ui'

export default function RegisterScreen() {
  const session = useSession((state) => state.session)
  const me = useMe()
  const client = useQueryClient()
  const [name, setName] = useState(me.data?.fullName ?? '')
  const [language, setLanguage] = useState<'en' | 'tw'>(me.data?.language === 'tw' ? 'tw' : 'en')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (me.data?.language === 'tw' || me.data?.language === 'en') setLanguage(me.data.language)
  }, [me.data?.language])

  const save = useMutation({
    mutationFn: () => updateMe({ fullName: name.trim(), language }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.me })
      router.replace('/')
    },
    onError: (cause) => setError(errorText(cause)),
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
      <Stack space={24}>
        <Hero
          icon="user"
          title="What's your name?"
          subtitle="Riders see this when they pick you up"
        />
        <TextField
          value={name}
          onChangeText={setName}
          placeholder="Full name"
          autoComplete="name"
          error={error}
        />
        <Stack space={16}>
          <ListRow
            icon="user"
            label="English"
            selected={language === 'en'}
            onPress={() => setLanguage('en')}
          />
          <ListRow
            icon="user"
            label="Twi"
            selected={language === 'tw'}
            onPress={() => setLanguage('tw')}
          />
        </Stack>
      </Stack>
    </Screen>
  )
}
