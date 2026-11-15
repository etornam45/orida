import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/button'
import { TextField } from '@/components/text-field'
import { useDraftOrderStore } from '@/lib/draft-store'
import { colors, radius, spacing, type } from '@/theme'

export default function NewOrderDropoffScreen() {
  const router = useRouter()
  const dropoff = useDraftOrderStore((s) => s.dropoff)
  const setDropoff = useDraftOrderStore((s) => s.setDropoff)

  const [landmarkText, setLandmarkText] = useState(dropoff?.landmark || '')
  const [error, setError] = useState<string | null>(null)

  const handleNext = () => {
    if (!dropoff) {
      setError('Please select a drop-off point.')
      return
    }
    if (!landmarkText.trim()) {
      setError('A landmark description is required (e.g. KNUST Commercial Area).')
      return
    }
    setDropoff({
      ...dropoff,
      landmark: landmarkText.trim(),
    })
    router.push('/order/new/package')
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.stepIndicator}>
            <View style={styles.stepDot} />
            <View style={[styles.stepDot, styles.stepActive]} />
            <View style={styles.stepDot} />
            <View style={styles.stepDot} />
          </View>

          <Text style={type.heading}>Where is it going?</Text>
          <Text style={styles.subtitle}>
            Enter the destination and clear landmark details so the rider can navigate quickly.
          </Text>

          {/* Place selector card */}
          <Pressable
            style={styles.placeSelector}
            onPress={() =>
              router.push({
                pathname: '/place-picker',
                params: { field: 'dropoff' },
              })
            }
          >
            <View style={styles.pinCircle}>
              <Text style={styles.pinIcon}>■</Text>
            </View>
            <View style={styles.placeTextContainer}>
              <Text style={styles.placeLabel}>Drop-off Location</Text>
              <Text style={dropoff ? styles.placeSelected : styles.placePlaceholder} numberOfLines={2}>
                {dropoff?.text || 'Tap to search place or pin on map'}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          {/* Landmark description (Required) */}
          <View style={styles.landmarkSection}>
            <TextField
              label="Landmark & Receiver Instructions (Required)"
              value={landmarkText}
              onChangeText={(t) => {
                setLandmarkText(t)
                setError(null)
              }}
              placeholder="e.g. Near Main Gate, opposite Barclays bank"
              multiline
              numberOfLines={3}
              style={styles.textArea}
            />
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.footer}>
            <Button title="Continue to Package Details →" onPress={handleNext} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  stepIndicator: { flexDirection: 'row', gap: 6, marginBottom: spacing.xs },
  stepDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
  stepActive: { backgroundColor: colors.primary, width: 24 },
  subtitle: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  placeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  pinCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: '#FEF3F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinIcon: { color: colors.danger, fontSize: 18 },
  placeTextContainer: { flex: 1 },
  placeLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  placeSelected: { fontSize: 15, fontWeight: '600', color: colors.text, marginTop: 2 },
  placePlaceholder: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 22, color: colors.textMuted },
  landmarkSection: { marginTop: spacing.sm },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 14 },
  footer: { marginTop: 'auto', paddingTop: spacing.md },
})
