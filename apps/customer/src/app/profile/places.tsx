import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme, Text, Screen, SolarIcon } from '@orida/ui'

export default function PlacesProfilePage() {
  const router = useRouter()
  const { colors, space } = useTheme()

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="arrowLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>Saved Places</Text>
      </View>
      <View style={[styles.center, { padding: space[6], gap: space[3] }]}>
        <SolarIcon name="mapPin" size={48} color={colors.brand} />
        <Text variant="headline" color={colors.text} style={{ textAlign: 'center' }}>
          Saved Places
        </Text>
        <Text variant="body" color={colors.textMuted} style={styles.subtitle}>
          Save frequently used pickup and drop-off spots across Greater Kumasi like Kejetia, KNUST, or Adum for faster orders.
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
