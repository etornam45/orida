import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import {
  Alert,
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
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function RateOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmitRating = async () => {
    setSubmitting(true)
    try {
      // In production calls POST /orders/:id/rating
      router.replace('/(tabs)/home')
    } catch {
      router.replace('/(tabs)/home')
    }
  }

  const handleSkip = () => {
    router.replace('/(tabs)/home')
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.header}>
            <Text style={styles.badge}>Package Delivered</Text>
            <Text style={type.heading}>How was your delivery?</Text>
            <Text style={styles.subtitle}>
              Your rating helps keep the Orida rider community reliable in Kumasi.
            </Text>
          </View>

          {/* Star selector */}
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable key={star} onPress={() => setRating(star)}>
                <Text
                  style={[
                    styles.star,
                    star <= rating ? styles.starFilled : styles.starEmpty,
                  ]}
                >
                  ★
                </Text>
              </Pressable>
            ))}
          </View>

          <TextField
            label="Optional comment for the rider"
            value={comment}
            onChangeText={setComment}
            placeholder="e.g. Prompt delivery, very respectful."
            multiline
            numberOfLines={3}
          />

          <View style={styles.footer}>
            <Button
              title="Submit Rating"
              onPress={handleSubmitRating}
              loading={submitting}
            />
            <Pressable style={styles.skipBtn} onPress={handleSkip}>
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { padding: spacing.xl, gap: spacing.xl, flexGrow: 1, justifyContent: 'center' },
  header: { alignItems: 'center', gap: spacing.sm },
  badge: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  subtitle: { fontSize: 14, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginVertical: spacing.md },
  star: { fontSize: 44 },
  starFilled: { color: colors.accent },
  starEmpty: { color: colors.border },
  footer: { gap: spacing.md, marginTop: spacing.lg },
  skipBtn: { alignItems: 'center', paddingVertical: spacing.sm },
  skipText: { color: colors.textMuted, fontSize: 15, fontWeight: '600' },
})
