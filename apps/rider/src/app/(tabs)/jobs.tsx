import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useTheme, Text, Screen, EmptyState } from '@orida/ui'

export default function RiderJobsScreen() {
  const router = useRouter()
  const { colors, space } = useTheme()

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text variant="heading" color={colors.text}>Active & Past Jobs</Text>
      </View>
      <View style={styles.center}>
        <EmptyState
          title="No active jobs"
          description="Turn on Online mode on the Home tab to accept dispatch requests nearby in Kumasi."
          actionLabel="View Broadcasts"
          onAction={() => router.push('/(tabs)')}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
})
