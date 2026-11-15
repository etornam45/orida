import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  useTheme,
  Text,
  Button,
  Screen,
  SolarIcon,
} from '@orida/ui'

const REASONS = [
  'Motorcycle breakdown / flat tire',
  'Severe Kumasi traffic / road blocked',
  'Sender unreachable by phone',
  'Item exceeds motorcycle capacity',
]

export default function RiderCancelJobModal() {
  const router = useRouter()
  const { orderId } = useLocalSearchParams<{ orderId: string }>()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()
  const [selectedReason, setSelectedReason] = useState(REASONS[0])
  const [cancelling, setCancelling] = useState(false)

  const handleConfirmCancel = async () => {
    setCancelling(true)
    try {
      const res = await client.v1.orders({ id: orderId }).cancel.post({
        reason: selectedReason,
      })
      if (!res.data) {
        Alert.alert('Cancel failed', errorMessage(res, 'Could not cancel job.'))
        return
      }
      router.replace('/(tabs)')
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not cancel job.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="close" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>Cancel Job</Text>
      </View>

      <View style={[styles.body, { padding: space[4], gap: space[4] }]}>
        <Text variant="body" color={colors.textMuted}>
          Cancelling an accepted errand impacts customer satisfaction and may pause dispatch broadcasts.
        </Text>

        <Text variant="headline" color={colors.text}>Reason for cancellation</Text>
        <View style={{ gap: space[2] }}>
          {REASONS.map((reason) => {
            const isSelected = selectedReason === reason
            return (
              <Pressable
                key={reason}
                style={[
                  styles.reasonItem,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isSelected ? colors.brand : colors.border,
                    borderRadius: radius.md,
                  },
                  isSelected && { borderWidth: 2 },
                ]}
                onPress={() => setSelectedReason(reason)}
              >
                <View
                  style={[
                    styles.radio,
                    {
                      borderColor: isSelected ? colors.brand : colors.border,
                      backgroundColor: isSelected ? colors.brand : 'transparent',
                    },
                  ]}
                />
                <Text
                  variant="body"
                  color={isSelected ? colors.text : colors.textMuted}
                  style={{ flex: 1 }}
                >
                  {reason}
                </Text>
              </Pressable>
            )
          })}
        </View>

        <View style={{ gap: space[3], marginTop: space[4] }}>
          <Button
            title="Confirm Job Cancellation"
            variant="danger"
            size="lg"
            onPress={handleConfirmCancel}
            loading={cancelling}
          />
          <Pressable onPress={() => router.back()} style={styles.keepBtn}>
            <Text variant="button" color={colors.textMuted}>Keep Job</Text>
          </Pressable>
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
  body: { flex: 1 },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
  },
  keepBtn: { alignItems: 'center', paddingVertical: 10 },
})
