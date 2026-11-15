import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme, Text, Screen, SolarIcon, Button } from '@orida/ui'

export default function DeleteAccountProfilePage() {
  const router = useRouter()
  const { colors, space } = useTheme()

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="arrowLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>Delete Account</Text>
      </View>
      <View style={[styles.center, { padding: space[6], gap: space[4] }]}>
        <Text variant="headline" color={colors.danger} style={{ textAlign: 'center' }}>
          Permanent Account Deletion
        </Text>
        <Text variant="body" color={colors.textMuted} style={styles.subtitle}>
          Deleting your Orida account removes your active errand history, saved spots, and active sessions. This action cannot be reversed.
        </Text>
        <View style={{ width: '100%', marginTop: space[4] }}>
          <Button
            title="Delete My Account"
            variant="danger"
            size="lg"
            onPress={() => router.back()}
          />
        </View>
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
