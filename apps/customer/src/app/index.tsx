import { Redirect } from 'expo-router'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useAuth } from '@/lib/auth'
import { useTheme } from '@orida/ui'

export default function IndexScreen() {
  const { session, loading } = useAuth()
  const { colors } = useTheme()

  if (loading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.brand} />
      </View>
    )
  }

  // Go to tabs if session exists, else welcome screen
  return <Redirect href={session ? '/(tabs)' : '/(auth)/welcome'} />
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
