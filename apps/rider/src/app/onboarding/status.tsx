import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme, Text, Screen, StatusPill } from '@orida/ui'

export default function RiderStatusOnboarding() {
  const router = useRouter()
  const { colors, space } = useTheme()

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Text variant="button" color={colors.text}>←</Text>
        </Pressable>
        <Text variant="heading" color={colors.text}>Verification Status</Text>
      </View>
      <View style={[styles.center, { padding: space[6], gap: space[3] }]}>
        <StatusPill tone="brand" label="APPLICATION IN REVIEW" />
        <Text variant="headline" color={colors.text} style={{ textAlign: 'center', marginTop: space[2] }}>
          Account Under Review
        </Text>
        <Text variant="body" color={colors.textMuted} style={styles.subtitle}>
          Our Kumasi Hub team typically approves vetted rider applications within 2 to 4 business hours.
        </Text>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: { padding: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  subtitle: { textAlign: 'center', lineHeight: 22 },
})
