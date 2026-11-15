import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/button'
import { TextField } from '@/components/text-field'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [offerPrice, setOfferPrice] = useState(2500)
  const [eta, setEta] = useState('8')
  const [submitting, setSubmitting] = useState(false)

  const fetchOrder = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).get()
      if (res.data) {
        setOrder(res.data)
        if ((res.data as any).proposedPrice) {
          setOfferPrice((res.data as any).proposedPrice)
        }
      }
    } finally {
      setLoading(false)
    }
  }, [client, id])

  useEffect(() => {
    void fetchOrder()
  }, [fetchOrder])

  const handleMakeOffer = async () => {
    setSubmitting(true)
    try {
      const res = await client.v1.orders({ id }).offers.post({
        price: offerPrice,
        etaMinutes: parseInt(eta, 10) || 10,
      })
      if (!res.data) {
        Alert.alert('Offer error', errorMessage(res, 'Could not send offer.'))
        return
      }
      Alert.alert('Offer submitted!', 'The customer will review your price and ETA.')
      router.back()
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not send offer.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={type.label}>CUSTOMER'S PROPOSED PRICE</Text>
          <Text style={styles.priceHero}>
            GH₵ {((order.proposedPrice || 2500) / 100).toFixed(0)}
          </Text>
          <Text style={styles.feeNotice}>Platform fee if confirmed: GH₵ 2.00</Text>
        </View>

        <View style={styles.card}>
          <Text style={type.label}>ROUTE</Text>
          <Text style={styles.routeItem}>● Pickup: {order.pickup?.text}</Text>
          <Text style={styles.routeItem}>■ Drop-off: {order.dropoff?.text}</Text>
          <Text style={styles.pkgSize}>Size: {order.packageSize?.toUpperCase()}</Text>
        </View>

        <View style={styles.card}>
          <Text style={type.label}>YOUR OFFER</Text>
          <View style={styles.stepperRow}>
            <Pressable
              style={styles.stepBtn}
              onPress={() => setOfferPrice((p) => Math.max(1500, p - 100))}
            >
              <Text style={styles.stepBtnText}>⊖</Text>
            </Pressable>
            <Text style={styles.offerDisplay}>GH₵ {(offerPrice / 100).toFixed(0)}</Text>
            <Pressable
              style={styles.stepBtn}
              onPress={() => setOfferPrice((p) => p + 100)}
            >
              <Text style={styles.stepBtnText}>⊕</Text>
            </Pressable>
          </View>

          <TextField
            label="Estimated Arrival at Pickup (Minutes)"
            value={eta}
            onChangeText={setEta}
            keyboardType="number-pad"
            placeholder="e.g. 8"
          />
        </View>

        <Button
          title={`Send Offer: GH₵ ${(offerPrice / 100).toFixed(0)}`}
          onPress={handleMakeOffer}
          loading={submitting}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  priceHero: { fontSize: 32, fontWeight: '800', color: colors.text },
  feeNotice: { fontSize: 13, color: colors.primary, fontWeight: '700' },
  routeItem: { fontSize: 14, color: colors.text, marginVertical: 2 },
  pkgSize: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    marginVertical: spacing.md,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 24, fontWeight: '700' },
  offerDisplay: { fontSize: 28, fontWeight: '800', color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
