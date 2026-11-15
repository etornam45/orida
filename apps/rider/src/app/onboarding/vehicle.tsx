import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme, Text, Screen, SolarIcon } from '@orida/ui'

export default function RiderVehicleOnboarding() {
  const router = useRouter()
  const { colors, space } = useTheme()

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="arrowLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>Vehicle Information</Text>
      </View>
      <View style={[styles.center, { padding: space[6], gap: space[3] }]}>
        <SolarIcon name="mapPin" size={48} color={colors.brand} />
        <Text variant="headline" color={colors.text} style={{ textAlign: 'center' }}>
          Motorcycle Details
        </Text>
        <Text variant="body" color={colors.textMuted} style={styles.subtitle}>
          Register your motorbike plate number, model (e.g. Royal / Haojue / Bajaj), and helmet count.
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
