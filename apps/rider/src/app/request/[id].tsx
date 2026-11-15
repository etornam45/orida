import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  useTheme,
  Text,
  Button,
  Field,
  PriceStepper,
  RouteSummary,
  Screen,
  SolarIcon,
} from '@orida/ui'

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()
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
      <Screen edges={['top', 'bottom']} backgroundColor={colors.bg}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      </Screen>
    )
  }

  return (
    <Screen edges={['top', 'bottom']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <SolarIcon name="arrowLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="heading" color={colors.text}>Order Offer</Text>
      </View>

      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
          <Text variant="caption" color={colors.textMuted}>CUSTOMER'S PROPOSED PRICE</Text>
          <Text variant="priceXl" color={colors.money}>
            GH₵ {((order.proposedPrice || 2500) / 100).toFixed(0)}
          </Text>
          <Text variant="small" color={colors.brand} style={{ fontWeight: '600' }}>
            Commission if confirmed: GH₵ 2.00
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
          <Text variant="headline" color={colors.text} style={{ marginBottom: space[2] }}>Route Details</Text>
          <RouteSummary
            pickupText={order.pickup?.text || 'Kejetia Market'}
            dropoffText={order.dropoff?.text || 'KNUST Gate'}
            distanceKm={order.distanceMeters ? order.distanceMeters / 1000 : undefined}
          />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, gap: space[3] }]}>
          <Text variant="headline" color={colors.text}>Your Offer & ETA</Text>
          <PriceStepper
            valuePesewas={offerPrice}
            onChange={setOfferPrice}
            minPesewas={1500}
            maxPesewas={10000}
            stepPesewas={100}
          />

          <Field
            label="Estimated Pickup Arrival (Minutes)"
            value={eta}
            onChangeText={setEta}
            keyboardType="number-pad"
            placeholder="e.g. 8"
          />
        </View>

        <Button
          title={`Send Offer: GH₵ ${(offerPrice / 100).toFixed(0)}`}
          variant="primary"
          size="lg"
          onPress={handleMakeOffer}
          loading={submitting}
          style={{ marginTop: space[2], marginBottom: space[4] }}
        />
      </ScrollView>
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
  container: { flexGrow: 1 },
  card: {
    padding: 16,
    borderWidth: 1,
    gap: 8,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
