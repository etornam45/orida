import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/button'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

const REASONS = [
  'Waited too long for a rider',
  'Need to change pickup/drop-off details',
  'Made other delivery arrangements',
  'Price negotiation could not agree',
]

export default function CancelModal() {
  const router = useRouter()
  const { orderId } = useLocalSearchParams<{ orderId: string }>()
  const { client } = useAuth()
  const [selectedReason, setSelectedReason] = useState(REASONS[0])
  const [cancelling, setCancelling] = useState(false)

  const handleConfirmCancel = async () => {
    setCancelling(true)
    try {
      const res = await client.v1.orders({ id: orderId }).cancel.post({
        reason: selectedReason,
      })
      if (!res.data) {
        Alert.alert('Cancel failed', errorMessage(res, 'Could not cancel order.'))
        return
      }
      router.replace('/(tabs)/home')
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not cancel order.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <View style={styles.overlay}>
      <View style={styles.modal}>
        <Text style={type.heading}>Cancel Order</Text>
        <Text style={styles.rulesText}>
          No cancellation fee applies if cancelled before rider arrival. Excessive cancellations may incur account penalties.
        </Text>

        <Text style={type.label}>Reason for cancellation</Text>
        <View style={styles.reasonsList}>
          {REASONS.map((r) => (
            <Pressable
              key={r}
              style={[
                styles.reasonRow,
                selectedReason === r && styles.reasonSelected,
              ]}
              onPress={() => setSelectedReason(r)}
            >
              <Text style={styles.reasonRadio}>{selectedReason === r ? '◉' : '○'}</Text>
              <Text style={styles.reasonText}>{r}</Text>
            </Pressable>
          ))}
        </View>

        <Button
          title="Confirm Cancellation"
          onPress={handleConfirmCancel}
          loading={cancelling}
        />
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>Keep Order Active</Text>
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
  rulesText: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  reasonsList: { gap: spacing.xs, marginVertical: spacing.xs },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.sm,
  },
  reasonSelected: { backgroundColor: colors.primarySoft },
  reasonRadio: { fontSize: 16, color: colors.primary },
  reasonText: { fontSize: 14, color: colors.text, flex: 1 },
  backLink: { alignSelf: 'center', padding: spacing.xs },
  backLinkText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
})
