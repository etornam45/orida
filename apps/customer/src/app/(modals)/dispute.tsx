import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import {
  useTheme,
  Text,
  Button,
  Field,
  Screen,
  SolarIcon,
} from '@orida/ui'

export default function DisputeModal() {
  const router = useRouter()
  const { orderId } = useLocalSearchParams<{ orderId: string }>()
  const { colors, space, radius } = useTheme()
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
    <Screen edges={['top', 'bottom']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="close" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>Report an Issue</Text>
      </View>

      <View style={[styles.body, { padding: space[4], gap: space[4] }]}>
        <Text variant="body" color={colors.textMuted}>
          Having trouble with this delivery? Describe what happened and our Kumasi support team will step in.
        </Text>

        <Field
          label="What went wrong?"
          value={reason}
          onChangeText={setReason}
          placeholder="e.g. Rider asked for extra cash / package damaged / rider unreachable"
          multiline
          numberOfLines={4}
          style={{ minHeight: 100 }}
        />

        <View style={{ gap: space[3], marginTop: space[4] }}>
          <Button
            title="Submit Report"
            variant="danger"
            size="lg"
            onPress={handleSubmitDispute}
            loading={submitting}
          />
          <Pressable onPress={() => router.back()} style={styles.cancelLink}>
            <Text variant="button" color={colors.textMuted}>Cancel</Text>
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
  cancelLink: { alignItems: 'center', paddingVertical: 10 },
})
