import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, radius, spacing, type } from '@/theme'

export default function RiderJobsScreen() {
  const router = useRouter()
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={type.heading}>Active & Past Jobs</Text>
      </View>
      <View style={styles.center}>
        <Text style={styles.title}>No active jobs right now</Text>
        <Text style={styles.desc}>
          Turn on Online status on the Home tab to receive requests nearby in Kumasi.
        </Text>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  desc: { fontSize: 14, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
})
