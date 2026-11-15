import { Stack, useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, spacing } from '@/theme'

export default function NewOrderLayout() {
  const router = useRouter()

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        headerLeft: () => (
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
        ),
      }}
    >
      <Stack.Screen name="pickup" options={{ title: 'Pickup Location' }} />
      <Stack.Screen name="dropoff" options={{ title: 'Drop-off Location' }} />
      <Stack.Screen name="package" options={{ title: 'Package Details' }} />
      <Stack.Screen name="price" options={{ title: 'Review & Price' }} />
    </Stack>
  )
}

const styles = StyleSheet.create({
  backButton: { paddingRight: spacing.md, paddingVertical: spacing.xs },
  backText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
})
