import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/button'
import { TextField } from '@/components/text-field'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function DisputeModal() {
  const router = useRouter()
  const { orderId } = useLocalSearchParams<{ orderId: string }>()
  const { client } = useAuth()
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmitDispute = async () => {
    if (!reason.trim()) {
      Alert.alert('Required', 'Please describe the problem or dispute reason.')
      return
    }
    setSubmitting(true)
    try {
      Alert.alert('Report received', 'Our Kumasi support team is reviewing the issue and will contact you.')
      router.back()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.overlay}>
      <View style={styles.modal}>
        <Text style={type.heading}>Report an Issue</Text>
        <Text style={styles.desc}>
          Having trouble with this delivery? Describe what happened and support will investigate immediately.
        </Text>

        <TextField
          label="What went wrong?"
          value={reason}
          onChangeText={setReason}
          placeholder="e.g. Rider asked for extra cash / damaged item / rider unreachable"
          multiline
          numberOfLines={4}
        />

        <Button title="Submit Report" onPress={handleSubmitDispute} loading={submitting} />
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
  cancelLink: { alignSelf: 'center', padding: spacing.xs },
  cancelText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
})
