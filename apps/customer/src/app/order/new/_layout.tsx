import { Stack } from 'expo-router'
import { useTheme } from '@orida/ui'

export default function NewOrderLayout() {
  const { colors } = useTheme()

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="price" />
    </Stack>
  )
}
