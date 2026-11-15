import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, radius, spacing, type } from '@/theme'

export default function GenericProfilePage() {
  const router = useRouter()
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
      </View>
      <View style={styles.center}>
        <Text style={type.heading}>Saved Places</Text>
        <Text style={styles.subtitle}>
          Save frequently used pickup and drop-off spots across Greater Kumasi.
        </Text>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.md },
  backBtn: { padding: spacing.xs },
  backText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  center: { padding: spacing.xl, gap: spacing.sm, alignItems: 'center' },
  subtitle: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
})
