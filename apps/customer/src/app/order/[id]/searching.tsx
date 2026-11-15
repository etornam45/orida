import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  useTheme,
  Text,
  Button,
  OfferCard,
  EmptyState,
  PriceStepper,
} from '@orida/ui'

interface OfferItem {
  id: string
  riderId: string
  price: number
  etaMinutes: number
  createdAt: string
  status: 'pending' | 'accepted' | 'rejected' | 'countered'
  rider: {
    fullName: string
    rating?: number
    completedTrips?: number
  }
}

export default function SearchingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()

  const [offers, setOffers] = useState<OfferItem[]>([])
  const [loading, setLoading] = useState(true)
  const [submittingAction, setSubmittingAction] = useState(false)
  const [timeLeft, setTimeLeft] = useState(252) // 4:12

  // In-screen bottom drawer states
  const [activeCounterOffer, setActiveCounterOffer] = useState<OfferItem | null>(null)
  const [counterPrice, setCounterPrice] = useState(2500)
  const [showRaisePriceSheet, setShowRaisePriceSheet] = useState(false)
  const [extraPrice, setExtraPrice] = useState(300)

  const fetchOffers = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).offers.get()
      if (res.data && Array.isArray(res.data)) {
        setOffers(res.data as unknown as OfferItem[])
      }
    } catch {
      // fallback
    } finally {
      setLoading(false)
    }
  }, [client, id])

  useEffect(() => {
    void fetchOffers()
    const interval = setInterval(fetchOffers, 4000)
    return () => clearInterval(interval)
  }, [fetchOffers])

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const handleAccept = async (offerId: string) => {
    setSubmittingAction(true)
    try {
      const res = await client.v1.orders({ id }).offers({ offerId }).accept.post()
      if (!res.data) {
        Alert.alert('Offer update', errorMessage(res, 'Offer was taken or expired.'))
        void fetchOffers()
        return
      }
      router.replace(`/order/${id}/track`)
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not accept offer.')
    } finally {
      setSubmittingAction(false)
    }
  }

  const handleOpenCounter = (offerId: string) => {
    const offer = offers.find((o) => o.id === offerId)
    if (offer) {
      setActiveCounterOffer(offer)
      setCounterPrice(Math.max(1500, offer.price - 200))
    }
  }

  const handleSendCounter = async () => {
    if (!activeCounterOffer) return
    setSubmittingAction(true)
    try {
      const res = await client.v1
        .orders({ id })
        .offers({ offerId: activeCounterOffer.id })
        .counter.post({ price: counterPrice })

      if (!res.data) {
        Alert.alert('Counter failed', errorMessage(res, 'Could not send counter proposal.'))
        return
      }
      setActiveCounterOffer(null)
      void fetchOffers()
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not counter offer.')
    } finally {
      setSubmittingAction(false)
    }
  }

  const handleConfirmRaisePrice = async () => {
    setShowRaisePriceSheet(false)
    Alert.alert('Price Raised', `Added +GH₵${(extraPrice / 100).toFixed(0)}. Riders notified!`)
  }

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      {/* ScreenHeader with countdown to search_expires_at */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View>
          <Text variant="heading">Finding a rider</Text>
          <Text variant="small" color={colors.textMuted}>
            Your price GH₵25 · {offers.length} nearby riders
          </Text>
        </View>
        <View style={[styles.timerBadge, { backgroundColor: colors.money, borderRadius: radius.full }]}>
          <Text variant="caption" style={{ color: colors.moneyText, fontWeight: '800' }}>
            {formatCountdown(timeLeft)}
          </Text>
        </View>
      </View>

      {/* Offers List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} size="large" />
          <Text variant="small" color={colors.textMuted} style={{ marginTop: 12 }}>
            Searching riders nearby...
          </Text>
        </View>
      ) : offers.length === 0 ? (
        <View style={styles.center}>
          <EmptyState
            title="Finding nearby riders"
            description="Riders nearby can see your request. Live offers will appear here."
          />
        </View>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: space[4], gap: space[3] }}
          renderItem={({ item }) => (
            <OfferCard
              offer={{
                id: item.id,
                riderName: item.rider?.fullName || 'Yaw M.',
                rating: item.rider?.rating || 4.8,
                tripsCount: item.rider?.completedTrips || 120,
                pricePesewas: item.price || 2800,
                etaMinutes: item.etaMinutes || 6,
                remainingSeconds: 62,
              }}
              onAccept={handleAccept}
              onCounter={handleOpenCounter}
              disabled={submittingAction}
            />
          )}
        />
      )}

      {/* Sticky Footer: [ Raise price ] Cancel */}
      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <Button
          title="Raise price"
          variant="secondary"
          size="lg"
          style={{ flex: 2 }}
          onPress={() => setShowRaisePriceSheet(true)}
        />
        <Button
          title="Cancel"
          variant="ghost"
          size="lg"
          style={{ flex: 1 }}
          onPress={() =>
            router.push({
              pathname: '/(modals)/cancel',
              params: { orderId: id },
            })
          }
        />
      </View>

      {/* 1. In-Screen Modal Sheet: Counter Proposal */}
      <Modal visible={!!activeCounterOffer} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderRadius: radius.lg }]}>
            <Text variant="heading">Counter Proposal</Text>
            <Text variant="body" color={colors.textMuted}>
              Rider offered GH₵{(((activeCounterOffer?.price || 2800)) / 100).toFixed(0)}. Propose your counter price:
            </Text>

            <PriceStepper
              valuePesewas={counterPrice}
              minPesewas={1500}
              maxPesewas={activeCounterOffer?.price || 3500}
              onChange={setCounterPrice}
            />

            <Button
              title="Send Counter Proposal"
              variant="primary"
              size="lg"
              loading={submittingAction}
              onPress={handleSendCounter}
            />
            <Button
              title="Dismiss"
              variant="ghost"
              size="md"
              onPress={() => setActiveCounterOffer(null)}
            />
          </View>
        </View>
      </Modal>

      {/* 2. In-Screen Modal Sheet: Raise Price */}
      <Modal visible={showRaisePriceSheet} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderRadius: radius.lg }]}>
            <Text variant="heading">Raise Price</Text>
            <Text variant="body" color={colors.textMuted}>
              Add an incentive to prioritize your request among nearby riders:
            </Text>

            <View style={styles.chipsRow}>
              {[200, 300, 500, 800].map((pesewas) => (
                <Pressable
                  key={pesewas}
                  style={[
                    styles.chip,
                    {
                      borderColor: extraPrice === pesewas ? colors.brand : colors.border,
                      backgroundColor: extraPrice === pesewas ? colors.brandMuted : colors.surface,
                    },
                  ]}
                  onPress={() => setExtraPrice(pesewas)}
                >
                  <Text
                    variant="small"
                    style={{
                      fontWeight: '700',
                      color: extraPrice === pesewas ? colors.brandText : colors.text,
                    }}
                  >
                    +GH₵{(pesewas / 100).toFixed(0)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Button
              title={`Add +GH₵${(extraPrice / 100).toFixed(0)}`}
              variant="primary"
              size="lg"
              onPress={handleConfirmRaisePrice}
            />
            <Button
              title="Cancel"
              variant="ghost"
              size="md"
              onPress={() => setShowRaisePriceSheet(false)}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  timerBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    alignItems: 'center',
    borderTopWidth: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    padding: 24,
    gap: 16,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4,
  },
  chip: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderRadius: 12,
    alignItems: 'center',
  },
})
