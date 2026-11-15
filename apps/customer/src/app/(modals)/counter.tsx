import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/button'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function CounterModal() {
  const router = useRouter()
  const { orderId, offerId, currentPrice } = useLocalSearchParams<{
    orderId: string
    offerId: string
    currentPrice: string
  }>()
  const { client } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const base = currentPrice ? parseInt(currentPrice, 10) : 2500
  const [counterPrice, setCounterPrice] = useState(Math.max(1500, base - 200))

  const handleSendCounter = async () => {
    setSubmitting(true)
    try {
      const res = await client.v1.orders({ id: orderId }).offers({ offerId }).counter.post({
        price: counterPrice,
      })
      if (!res.data) {
        Alert.alert('Counter failed', errorMessage(res, 'Could not send counter proposal.'))
        return
      }
      router.back()
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not counter offer.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.overlay}>
      <View style={styles.modal}>
        <Text style={type.heading}>Counter Rider Offer</Text>
        <Text style={styles.desc}>
          Rider offered GH₵ {(base / 100).toFixed(0)}. What is your counter proposal?
        </Text>

        <View style={styles.stepper}>
          <Pressable
            style={styles.btn}
            onPress={() => setCounterPrice((p) => Math.max(1500, p - 100))}
          >
            <Text style={styles.btnText}>⊖</Text>
          </Pressable>
          <Text style={styles.priceDisplay}>GH₵ {(counterPrice / 100).toFixed(0)}</Text>
          <Pressable
            style={styles.btn}
            onPress={() => setCounterPrice((p) => p + 100)}
          >
            <Text style={styles.btnText}>⊕</Text>
          </Pressable>
        </View>

        <Button title="Send Counter" onPress={handleSendCounter} loading={submitting} />
        <Pressable onPress={() => router.back()} style={styles.cancelLink}>
          <Text style={styles.cancelText}>Back</Text>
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
  desc: { fontSize: 14, color: colors.textMuted },
  stepper: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xl,
    marginVertical: spacing.md,
  },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 24, fontWeight: '700' },
  priceDisplay: { fontSize: 28, fontWeight: '800', color: colors.text },
  cancelLink: { alignSelf: 'center', padding: spacing.xs },
  cancelText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
})
