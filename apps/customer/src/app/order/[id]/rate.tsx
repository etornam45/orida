import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import {
  useTheme,
  Text,
  Button,
  Field,
  Screen,
  StatusPill,
} from '@orida/ui'

export default function RateOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { colors, space, radius } = useTheme()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmitRating = async () => {
    setSubmitting(true)
    try {
      // In production calls POST /orders/:id/rating
      router.replace('/(tabs)')
    } catch {
      router.replace('/(tabs)')
    }
  }

  const handleSkip = () => {
    router.replace('/(tabs)')
  }

  return (
    <Screen edges={['top', 'bottom']} backgroundColor={colors.bg}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={[styles.container, { padding: space[6], gap: space[6] }]}>
          <View style={styles.header}>
            <StatusPill tone="success" label="Package Delivered" />
            <Text variant="display" color={colors.text} style={{ textAlign: 'center', marginTop: space[2] }}>
              How was your delivery?
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.subtitle}>
              Your rating helps keep the Orida rider community reliable across Kumasi.
            </Text>
          </View>

          {/* Star selector */}
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable key={star} onPress={() => setRating(star)} hitSlop={8}>
                <Text
                  style={[
                    styles.star,
                    { color: star <= rating ? colors.money : colors.border },
                  ]}
                >
                  ★
                </Text>
              </Pressable>
            ))}
          </View>

          <Field
            label="Optional comment for the rider"
            value={comment}
            onChangeText={setComment}
            placeholder="e.g. Prompt delivery, very polite and careful with items."
            multiline
            numberOfLines={3}
            style={{ minHeight: 80 }}
          />

          <View style={{ gap: space[3], marginTop: space[4] }}>
            <Button
              title="Submit Rating"
              variant="primary"
              size="lg"
              onPress={handleSubmitRating}
              loading={submitting}
            />
            <Pressable style={styles.skipBtn} onPress={handleSkip}>
              <Text variant="button" color={colors.textMuted}>Skip for now</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center' },
  header: { alignItems: 'center', gap: 8 },
  subtitle: { textAlign: 'center', lineHeight: 22 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginVertical: 12 },
  star: { fontSize: 44 },
  skipBtn: { alignItems: 'center', paddingVertical: 10 },
})
