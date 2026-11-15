import { normalizePhone, type PackageSize } from '@orida/shared'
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

const SIZES: { id: PackageSize; label: string; desc: string }[] = [
  { id: 'small', label: 'Small', desc: 'Documents, food, phone, keys (< 2kg)' },
  { id: 'medium', label: 'Medium', desc: 'Shoebox, clothing, bag (< 8kg)' },
  { id: 'large', label: 'Large', desc: 'Big parcel, multiple boxes (< 20kg)' },
]

export default function NewOrderPackageScreen() {
  const router = useRouter()
  const packageSize = useDraftOrderStore((s) => s.packageSize)
  const setPackageSize = useDraftOrderStore((s) => s.setPackageSize)
  const packageNote = useDraftOrderStore((s) => s.packageNote)
  const setPackageNote = useDraftOrderStore((s) => s.setPackageNote)
  const receiverName = useDraftOrderStore((s) => s.receiverName)
  const receiverPhone = useDraftOrderStore((s) => s.receiverPhone)
  const setReceiver = useDraftOrderStore((s) => s.setReceiver)

  const [name, setName] = useState(receiverName)
  const [phone, setPhone] = useState(receiverPhone)
  const [note, setNote] = useState(packageNote)
  const [error, setError] = useState<string | null>(null)

  const handleNext = () => {
    setError(null)
    if (!name.trim()) {
      setError('Please provide the receiver name.')
      return
    }
    let validPhone: string
    try {
      validPhone = normalizePhone(phone)
    } catch {
      setError('Please enter a valid Ghana phone number for the receiver.')
      return
    }

    setReceiver(name.trim(), validPhone)
    setPackageNote(note.trim())
    router.push('/order/new/price')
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
            <View style={styles.stepDot} />
            <View style={[styles.stepDot, styles.stepActive]} />
            <View style={styles.stepDot} />
          </View>

          <Text style={type.heading}>Package & Receiver</Text>
          <Text style={styles.subtitle}>
            Select the parcel size and who will receive the delivery in Kumasi.
          </Text>

          {/* Package Size options */}
          <View style={styles.sizeSection}>
            <Text style={type.label}>Package Size</Text>
            {SIZES.map((size) => (
              <Pressable
                key={size.id}
                style={[
                  styles.sizeCard,
                  packageSize === size.id && styles.sizeCardActive,
                ]}
                onPress={() => setPackageSize(size.id)}
              >
                <View style={styles.sizeHeader}>
                  <Text
                    style={[
                      styles.sizeLabel,
                      packageSize === size.id && styles.sizeLabelActive,
                    ]}
                  >
                    {size.label}
                  </Text>
                  {packageSize === size.id && <Text style={styles.checkIcon}>✓</Text>}
                </View>
                <Text style={styles.sizeDesc}>{size.desc}</Text>
              </Pressable>
            ))}
          </View>

          {/* Receiver Info */}
          <View style={styles.receiverSection}>
            <Text style={type.label}>Receiver Details</Text>
            <TextField
              label="Receiver Full Name"
              value={name}
              onChangeText={(t) => {
                setName(t)
                setError(null)
              }}
              placeholder="e.g. Ama Serwaa"
            />
            <TextField
              label="Receiver Phone Number"
              value={phone}
              onChangeText={(t) => {
                setPhone(t)
                setError(null)
              }}
              placeholder="024 456 7890"
              keyboardType="phone-pad"
            />
            <TextField
              label="Package Note / Fragile Instructions (Optional)"
              value={note}
              onChangeText={setNote}
              placeholder="e.g. Glass bottle inside, handle with care"
              multiline
              numberOfLines={2}
            />
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.footer}>
            <Button title="Continue to Price Review →" onPress={handleNext} />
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
  sizeSection: { gap: spacing.xs },
  sizeCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  sizeCardActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  sizeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sizeLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  sizeLabelActive: { color: colors.primary },
  checkIcon: { color: colors.primary, fontWeight: '800', fontSize: 16 },
  sizeDesc: { fontSize: 12, color: colors.textMuted },
  receiverSection: { gap: spacing.md, marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: 14 },
  footer: { marginTop: 'auto', paddingTop: spacing.md },
})
