import { normalizePhone, type PackageSize } from '@orida/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDraftOrderStore } from '@/lib/draft-store'
import {
  useTheme,
  Text,
  Button,
  Field,
  PhoneField,
  Banner,
  SolarIcon,
} from '@orida/ui'

const SIZES: { id: PackageSize; label: string; desc: string }[] = [
  { id: 'small', label: 'Small', desc: 'Documents, food, keys' },
  { id: 'medium', label: 'Medium', desc: 'Shoebox, clothing, bag' },
  { id: 'large', label: 'Large', desc: 'Multiple boxes, parcel' },
]

export default function NewOrderDetailsScreen() {
  const router = useRouter()
  const { colors, space, radius } = useTheme()

  const pickup = useDraftOrderStore((s) => s.pickup)
  const dropoff = useDraftOrderStore((s) => s.dropoff)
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
    if (!pickup) {
      setError('Please select a pickup point.')
      return
    }
    if (!dropoff) {
      setError('Please select a drop-off point.')
      return
    }
    if (!name.trim()) {
      setError('Please provide the receiver name.')
      return
    }

    let validPhone = phone.trim()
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Text variant="button" color={colors.brand}>← Cancel</Text>
          </Pressable>
          <Text variant="headline">Send a Package</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Minimal 2-Step Progress Header */}
          <View style={styles.progressRow}>
            <View style={[styles.progressPill, styles.progressActive, { backgroundColor: colors.brand }]}>
              <Text variant="caption" color={colors.textInverse}>1. Route & Details</Text>
            </View>
            <View style={[styles.progressPill, { backgroundColor: colors.surfaceMuted }]}>
              <Text variant="caption" color={colors.textMuted}>2. Price & Confirm</Text>
            </View>
          </View>

          {/* 1. Route Section Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: space[4],
                gap: space[3],
              },
            ]}
          >
            <Text variant="caption" color={colors.textMuted}>ROUTE</Text>

            {/* Pickup Selector */}
            <Pressable
              style={[styles.placeRow, { borderColor: colors.border }]}
              onPress={() => router.push({ pathname: '/place-picker', params: { field: 'pickup' } })}
            >
              <View style={[styles.dotCircle, { backgroundColor: colors.brandMuted }]}>
                <SolarIcon name="map" size={18} color={colors.brand} />
              </View>
              <View style={styles.placeTextContainer}>
                <Text variant="caption" color={colors.brand}>PICKUP</Text>
                <Text variant="body" numberOfLines={1} style={{ fontWeight: pickup ? '700' : '400' }}>
                  {pickup?.text || 'Select pickup location'}
                </Text>
              </View>
              <Text variant="body" color={colors.textMuted}>›</Text>
            </Pressable>

            {/* Destination Selector */}
            <Pressable
              style={[styles.placeRow, { borderColor: colors.border }]}
              onPress={() => router.push({ pathname: '/place-picker', params: { field: 'dropoff' } })}
            >
              <View style={[styles.dotCircle, { backgroundColor: colors.dangerMuted }]}>
                <SolarIcon name="routing" size={18} color={colors.danger} />
              </View>
              <View style={styles.placeTextContainer}>
                <Text variant="caption" color={colors.danger}>DROP-OFF</Text>
                <Text variant="body" numberOfLines={1} style={{ fontWeight: dropoff ? '700' : '400' }}>
                  {dropoff?.text || 'Select destination'}
                </Text>
              </View>
              <Text variant="body" color={colors.textMuted}>›</Text>
            </Pressable>
          </View>

          {/* 2. Package Size Chips */}
          <View style={{ gap: space[2] }}>
            <Text variant="caption" color={colors.textMuted}>PACKAGE SIZE</Text>
            <View style={styles.sizesRow}>
              {SIZES.map((s) => {
                const isSelected = packageSize === s.id
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setPackageSize(s.id)}
                    style={[
                      styles.sizeChip,
                      {
                        backgroundColor: isSelected ? colors.brandMuted : colors.surface,
                        borderColor: isSelected ? colors.brand : colors.border,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <Text
                      variant="headline"
                      color={isSelected ? colors.brandText : colors.text}
                      style={{ fontWeight: '700' }}
                    >
                      {s.label}
                    </Text>
                    <Text variant="small" color={colors.textMuted}>
                      {s.desc}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* 3. Receiver Information */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: space[4],
                gap: space[3],
              },
            ]}
          >
            <Text variant="caption" color={colors.textMuted}>RECEIVER DETAILS</Text>
            <Field
              label="Full Name"
              value={name}
              onChangeText={(t) => {
                setName(t)
                setError(null)
              }}
              placeholder="e.g. Ama Serwaa"
            />
            <PhoneField
              label="Phone Number"
              value={phone}
              onChangeText={(t) => {
                setPhone(t)
                setError(null)
              }}
              placeholder="024 456 7890"
            />
            <Field
              label="Delivery Note / Landmark (Optional)"
              value={note}
              onChangeText={setNote}
              placeholder="e.g. Blue kiosk near pharmacy, 2nd floor"
            />
          </View>

          {error ? <Banner tone="danger" message={error} /> : null}

          {/* Next Button */}
          <Button
            title="Continue to Price & Quote →"
            variant="primary"
            size="lg"
            onPress={handleNext}
            style={{ marginTop: space[2], marginBottom: space[4] }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 80 },
  container: { flexGrow: 1 },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
  },
  progressPill: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 999,
  },
  progressActive: {},
  card: {
    borderWidth: 1,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  dotCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeTextContainer: { flex: 1, gap: 2 },
  sizesRow: {
    gap: 8,
  },
  sizeChip: {
    borderWidth: 1.5,
    padding: 14,
    gap: 2,
  },
})
