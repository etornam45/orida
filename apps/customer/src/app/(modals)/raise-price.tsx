import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/button'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function RaisePriceModal() {
  const router = useRouter()
  const { orderId } = useLocalSearchParams<{ orderId: string }>()
  const { client } = useAuth()
  const [extraPrice, setExtraPrice] = useState(300) // +3 GH₵
  const [submitting, setSubmitting] = useState(false)

  const handleRaise = async () => {
    setSubmitting(true)
    try {
      Alert.alert('Price raised', 'Riders nearby have been alerted with your updated offer.')
      router.back()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.overlay}>
      <View style={styles.modal}>
        <Text style={type.heading}>Raise Price</Text>
        <Text style={styles.desc}>
          Increasing your offer gives nearby riders higher priority to accept your delivery.
        </Text>

        <View style={styles.chipsRow}>
          {[200, 300, 500, 800].map((pesewas) => (
            <Pressable
              key={pesewas}
              style={[
                styles.chip,
                extraPrice === pesewas && styles.chipActive,
              ]}
              onPress={() => setExtraPrice(pesewas)}
            >
              <Text
                style={[
                  styles.chipText,
                  extraPrice === pesewas && styles.chipActiveText,
                ]}
              >
                +GH₵ {(pesewas / 100).toFixed(0)}
              </Text>
            </Pressable>
          ))}
        </View>

        <Button title={`Add +GH₵ ${(extraPrice / 100).toFixed(0)}`} onPress={handleRaise} loading={submitting} />
        <Pressable onPress={() => router.back()} style={styles.cancelLink}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modal: {
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: radius.lg,
    gap: spacing.md,
  },
  desc: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  chipsRow: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.sm },
  chip: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontSize: 14, fontWeight: '700', color: colors.text },
  chipActiveText: { color: colors.primary },
  cancelLink: { alignSelf: 'center', padding: spacing.xs },
  cancelText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
})
