import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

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
  const [offers, setOffers] = useState<OfferItem[]>([])
  const [loading, setLoading] = useState(true)
  const [counterId, setCounterId] = useState<string | null>(null)
  const [submittingAction, setSubmittingAction] = useState(false)
  const [timeLeft, setTimeLeft] = useState(250) // ~4 mins search TTL

  const fetchOffers = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).offers.get()
      if (res.data && Array.isArray(res.data)) {
        setOffers(res.data as OfferItem[])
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

  const handleAccept = async (offer: OfferItem) => {
    setSubmittingAction(true)
    try {
      const res = await client.v1.orders({ id }).offers({ offerId: offer.id }).accept.post()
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

  const handleCounter = (offer: OfferItem) => {
    // Open counter modal
    router.push({
      pathname: '/(modals)/counter',
      params: { orderId: id, offerId: offer.id, currentPrice: offer.price },
    })
  }

  const handleCancelOrder = () => {
    router.push({
      pathname: '/(modals)/cancel',
      params: { orderId: id },
    })
  }

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Finding a rider</Text>
          <Text style={styles.headerSubtitle}>
            Nearby riders are viewing your request
          </Text>
        </View>
        <View style={styles.timerBadge}>
          <Text style={styles.timerText}>{formatCountdown(timeLeft)}</Text>
        </View>
      </View>

      {/* Offers Feed */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingPulse}>Broadcasting to riders...</Text>
        </View>
      ) : offers.length === 0 ? (
        <View style={styles.center}>
          <View style={styles.radarPulse}>
            <Text style={styles.radarIcon}>📡</Text>
          </View>
          <Text style={styles.waitingTitle}>Searching for riders nearby</Text>
          <Text style={styles.waitingDesc}>
            Incoming bids will appear here in real time. Each offer has a 90s response window.
          </Text>
        </View>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.offerCard}>
              <View style={styles.cardTop}>
                <View style={styles.riderRow}>
                  <View style={styles.riderAvatar}>
                    <Text style={styles.avatarLetter}>
                      {(item.rider?.fullName || 'R')[0]}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.riderName}>
                      {item.rider?.fullName || 'Rider'}
                    </Text>
                    <Text style={styles.ratingText}>
                      ★ {item.rider?.rating || 4.8} ({item.rider?.completedTrips || 42} trips)
                    </Text>
                  </View>
                </View>
                <View style={styles.priceContainer}>
                  <Text style={styles.offerPrice}>
                    GH₵ {(item.price / 100).toFixed(0)}
                  </Text>
                  <Text style={styles.offerEta}>{item.etaMinutes} min to pickup</Text>
                </View>
              </View>

              <View style={styles.actionsRow}>
                <Pressable
                  style={styles.counterBtn}
                  onPress={() => handleCounter(item)}
                  disabled={submittingAction}
                >
                  <Text style={styles.counterBtnText}>Counter</Text>
                </Pressable>
                <Pressable
                  style={styles.acceptBtn}
                  onPress={() => handleAccept(item)}
                  disabled={submittingAction}
                >
                  <Text style={styles.acceptBtnText}>Accept</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      {/* Sticky Bottom Actions */}
      <View style={styles.footer}>
        <Pressable
          style={styles.raisePriceBtn}
          onPress={() =>
            router.push({
              pathname: '/(modals)/raise-price',
              params: { orderId: id },
            })
          }
        >
          <Text style={styles.raisePriceText}>Raise price</Text>
        </Pressable>
        <Pressable style={styles.cancelBtn} onPress={handleCancelOrder}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  headerSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  timerBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  timerText: { fontSize: 14, fontWeight: '700', color: '#3A2E00' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  loadingPulse: { fontSize: 14, color: colors.textMuted },
  radarPulse: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarIcon: { fontSize: 36 },
  waitingTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  waitingDesc: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  list: { padding: spacing.lg, gap: spacing.md },
  offerCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  riderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  riderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: colors.primary, fontSize: 18, fontWeight: '700' },
  riderName: { fontSize: 16, fontWeight: '700', color: colors.text },
  ratingText: { fontSize: 13, color: colors.textMuted },
  priceContainer: { alignItems: 'flex-end' },
  offerPrice: { fontSize: 22, fontWeight: '800', color: colors.text },
  offerEta: { fontSize: 12, color: colors.textMuted },
  actionsRow: { flexDirection: 'row', gap: spacing.md },
  counterBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  counterBtnText: { fontSize: 14, fontWeight: '700', color: colors.text },
  acceptBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: { fontSize: 14, fontWeight: '700', color: colors.primaryText },
  footer: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  raisePriceBtn: {
    flex: 2,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raisePriceText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  cancelBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
})
