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

export default function NewOrderPickupScreen() {
  const router = useRouter()
  const pickup = useDraftOrderStore((s) => s.pickup)
  const setPickup = useDraftOrderStore((s) => s.setPickup)
  const pickupAccuracy = useDraftOrderStore((s) => s.pickupAccuracy)
  const setPickupAccuracy = useDraftOrderStore((s) => s.setPickupAccuracy)

  const [landmarkText, setLandmarkText] = useState(pickup?.landmark || '')
  const [error, setError] = useState<string | null>(null)

  const handleNext = () => {
    if (!pickup) {
      setError('Please select a pickup point.')
      return
    }
    if (!landmarkText.trim()) {
      setError('A landmark description is required (e.g. blue gate near pharmacy).')
      return
    }
    setPickup({
      ...pickup,
      landmark: landmarkText.trim(),
    })
    router.push('/order/new/dropoff')
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.stepIndicator}>
            <View style={[styles.stepDot, styles.stepActive]} />
            <View style={styles.stepDot} />
            <View style={styles.stepDot} />
            <View style={styles.stepDot} />
          </View>

          <Text style={type.heading}>Where should we pick up?</Text>
          <Text style={styles.subtitle}>
            Choose a location in Greater Kumasi and describe nearby landmarks for the rider.
          </Text>

          {/* Place selector card */}
          <Pressable
            style={styles.placeSelector}
            onPress={() =>
              router.push({
                pathname: '/place-picker',
                params: { field: 'pickup' },
              })
            }
          >
            <View style={styles.pinCircle}>
              <Text style={styles.pinIcon}>●</Text>
            </View>
            <View style={styles.placeTextContainer}>
              <Text style={styles.placeLabel}>Pickup Location</Text>
              <Text style={pickup ? styles.placeSelected : styles.placePlaceholder} numberOfLines={2}>
                {pickup?.text || 'Tap to search place or pin on map'}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          {/* Landmark description (Required) */}
          <View style={styles.landmarkSection}>
            <TextField
              label="Landmark & Exact Spot (Required)"
              value={landmarkText}
              onChangeText={(t) => {
                setLandmarkText(t)
                setError(null)
              }}
              placeholder="e.g. Blue kiosk opposite the Total station, 2nd floor"
              multiline
              numberOfLines={3}
              style={styles.textArea}
            />
          </View>

          {/* Accuracy selector */}
          <View style={styles.accuracySection}>
            <Text style={type.label}>Location Accuracy</Text>
            <View style={styles.accuracyRow}>
              {(['exact', 'landmark', 'area'] as const).map((acc) => (
                <Pressable
                  key={acc}
                  style={[
                    styles.accuracyOption,
                    pickupAccuracy === acc && styles.accuracyActive,
                  ]}
                  onPress={() => setPickupAccuracy(acc)}
                >
                  <Text
                    style={[
                      styles.accuracyText,
                      pickupAccuracy === acc && styles.accuracyActiveText,
                    ]}
                  >
                    {acc.charAt(0).toUpperCase() + acc.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.footer}>
            <Button title="Continue to Drop-off →" onPress={handleNext} />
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
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinIcon: { color: colors.primary, fontSize: 18 },
  placeTextContainer: { flex: 1 },
  placeLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  placeSelected: { fontSize: 15, fontWeight: '600', color: colors.text, marginTop: 2 },
  placePlaceholder: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 22, color: colors.textMuted },
  landmarkSection: { marginTop: spacing.sm },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  accuracySection: { gap: spacing.xs, marginTop: spacing.xs },
  accuracyRow: { flexDirection: 'row', gap: spacing.sm },
  accuracyOption: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  accuracyActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  accuracyText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  accuracyActiveText: { color: colors.primary },
  error: { color: colors.danger, fontSize: 14 },
  footer: { marginTop: 'auto', paddingTop: spacing.md },
})
