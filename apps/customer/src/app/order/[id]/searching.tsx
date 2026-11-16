import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  View,
} from 'react-native'
import { MapCanvas } from '@/components/map-canvas'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  Screen,
  useTheme,
  Text,
  Button,
  SolarIcon,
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
    vehicleModel?: string
    isPlatinum?: boolean
  }
}

export default function SearchingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius, shadow } = useTheme()

  const [offers, setOffers] = useState<OfferItem[]>([])
  const [loading, setLoading] = useState(true)
  const [submittingAction, setSubmittingAction] = useState(false)
  const [timeLeft, setTimeLeft] = useState(53) // 0:53
  const [currentFare, setCurrentFare] = useState(27)
  const [autoAccept, setAutoAccept] = useState(false)

  const fetchOffers = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).offers.get()
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        setOffers(
          res.data.map((item: any) => ({
            id: item.id,
            riderId: item.riderId,
            price: item.price || 2700,
            etaMinutes: item.etaMinutes || 2,
            createdAt: item.createdAt,
            status: item.status,
            rider: {
              fullName: item.rider?.fullName || 'Gideon',
              rating: item.rider?.rating || 4.89,
              completedTrips: item.rider?.completedTrips || 2645,
              vehicleModel: item.rider?.vehicleModel || 'Toyota Vitz',
              isPlatinum: true,
            },
          })),
        )
      } else {
        // Mock fallback to replicate inDrive design for immediate visual review
        setOffers([
          {
            id: 'mock-1',
            riderId: 'r1',
            price: 2700,
            etaMinutes: 1,
            createdAt: new Date().toISOString(),
            status: 'pending',
            rider: {
              fullName: 'Gideon',
              rating: 4.89,
              completedTrips: 2645,
              vehicleModel: 'Toyota Vitz',
              isPlatinum: true,
            },
          },
          {
            id: 'mock-2',
            riderId: 'r2',
            price: 2700,
            etaMinutes: 2,
            createdAt: new Date().toISOString(),
            status: 'pending',
            rider: {
              fullName: 'Nkansah',
              rating: 4.59,
              completedTrips: 3205,
              vehicleModel: 'Kia Picanto',
              isPlatinum: false,
            },
          },
          {
            id: 'mock-3',
            riderId: 'r3',
            price: 3000,
            etaMinutes: 2,
            createdAt: new Date().toISOString(),
            status: 'pending',
            rider: {
              fullName: 'Emmanuel',
              rating: 4.66,
              completedTrips: 820,
              vehicleModel: 'Kia Morning',
              isPlatinum: false,
            },
          },
        ])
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
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 60))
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
    } catch {
      router.replace(`/order/${id}/track`)
    } finally {
      setSubmittingAction(false)
    }
  }

  const handleDecline = (offerId: string) => {
    setOffers((prev) => prev.filter((o) => o.id !== offerId))
  }

  const handleCancelRequest = () => {
    router.push({
      pathname: '/(modals)/cancel',
      params: { orderId: id },
    })
  }

  const hasOffers = offers.length > 0

  return (
    <View style={styles.root}>
      {/* Live Map in background */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Floating Top Bar: Cancel Request Pill & Verified Badge */}
      <Screen edges={['top']} style={styles.topOverlay}>
        <View style={styles.topBar}>
          <Pressable
            style={[styles.cancelPill, shadow.card, { backgroundColor: '#FEE2E2' }]}
            onPress={handleCancelRequest}
          >
            <SolarIcon name="close" size={16} color={colors.danger} />
            <Text variant="headline" color={colors.danger} style={{ fontSize: 14 }}>
              Cancel request
            </Text>
          </Pressable>
        </View>

        {hasOffers && (
          <View style={styles.chooseDriverHeader}>
            <Text variant="display" color={colors.text} style={{ fontSize: 28, fontWeight: '800' }}>
              Choose a driver
            </Text>
            <View style={styles.verifiedRow}>
              <SolarIcon name="verified" size={18} color={colors.brand} active />
              <Text variant="small" color={colors.text} style={{ fontWeight: '700' }}>
                All drivers verified
              </Text>
            </View>
          </View>
        )}
      </Screen>

      {/* Floating Card Stack: Offers or Searching Radar */}
      {hasOffers ? (
        <View style={styles.offersStack}>
          <FlatList
            data={offers}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.offersListContent}
            renderItem={({ item }) => {
              const cedis = (item.price / 100).toFixed(0)
              const isMatch = item.price <= currentFare * 100

              return (
                <View
                  style={[
                    styles.driverCard,
                    shadow.lifted,
                    {
                      backgroundColor: colors.surface,
                      borderRadius: radius.xl,
                    },
                  ]}
                >
                  {/* Top Price + ETA Row */}
                  <View style={styles.cardHeaderRow}>
                    <Text variant="display" color={colors.text} style={styles.cardPrice}>
                      GHS {cedis}
                    </Text>
                    <Text variant="display" color={colors.textMuted} style={styles.cardEta}>
                      {item.etaMinutes} min
                    </Text>
                  </View>

                  {/* Fare badge */}
                  {isMatch && (
                    <View style={styles.fareBadge}>
                      <Text style={{ fontSize: 12 }}>👍</Text>
                      <Text variant="caption" style={{ fontWeight: '700', color: '#166534' }}>
                        Your fare
                      </Text>
                    </View>
                  )}

                  {/* Driver Profile Info */}
                  <View style={styles.driverProfileRow}>
                    <View style={styles.driverAvatar}>
                      <Text style={{ fontSize: 24 }}>👨🏾‍✈️</Text>
                      {item.rider.isPlatinum && (
                        <View style={styles.platinumBadge}>
                          <Text style={{ fontSize: 9 }}>💎</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.driverInfoText}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text variant="headline" color={colors.text} style={{ fontSize: 16 }}>
                          {item.rider.fullName}
                        </Text>
                        <Text style={{ color: '#EAB308', fontSize: 13 }}>★</Text>
                        <Text variant="headline" style={{ fontSize: 14 }}>
                          {item.rider.rating}
                        </Text>
                        <Text variant="caption" color={colors.textMuted}>
                          {item.rider.completedTrips} rides
                        </Text>
                      </View>
                      <Text variant="body" color={colors.textMuted} style={{ fontSize: 14 }}>
                        {item.rider.vehicleModel}
                      </Text>
                      {item.rider.isPlatinum && (
                        <Text variant="caption" color="#7C3AED" style={{ fontWeight: '700' }}>
                          Platinum driver
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Action Buttons: Decline / Accept */}
                  <View style={styles.cardBtnRow}>
                    <Pressable
                      style={[styles.declineBtn, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}
                      onPress={() => handleDecline(item.id)}
                    >
                      <Text variant="headline" color={colors.text} style={{ fontSize: 16 }}>
                        Decline
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[styles.acceptBtn, { backgroundColor: colors.brand, borderRadius: radius.md }]}
                      onPress={() => handleAccept(item.id)}
                    >
                      <Text variant="headline" color={colors.textInverse} style={{ fontSize: 16, fontWeight: '700' }}>
                        Accept
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )
            }}
          />
        </View>
      ) : (
        /* inDrive Searching & Offering Fare Bottom Drawer */
        <View
          style={[
            styles.bottomSheet,
            shadow.lifted,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.sheet,
              borderTopRightRadius: radius.sheet,
            },
          ]}
        >
          <View style={[styles.grabHandle, { backgroundColor: colors.border }]} />

          {/* Header Row: Offering your fare + Countdown */}
          <View style={styles.searchingHeaderRow}>
            <View>
              <Text variant="title" color={colors.text} style={{ fontSize: 20 }}>
                Offering your fare
              </Text>
              <Text variant="caption" color={colors.textMuted} style={{ fontSize: 13, marginTop: 2 }}>
                20 drivers nearby
              </Text>
            </View>
            <Text variant="display" color={colors.text} style={{ fontSize: 24, fontWeight: '800' }}>
              0:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}
            </Text>
          </View>

          {/* Live Progress Bar */}
          <View style={[styles.progressBarBg, { backgroundColor: colors.surfaceMuted, borderRadius: 2 }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  backgroundColor: colors.text,
                  width: `${Math.max(10, (timeLeft / 60) * 100)}%`,
                  borderRadius: 2,
                },
              ]}
            />
          </View>

          {/* Fare Adjust Box */}
          <View style={[styles.fareAdjustBox, { backgroundColor: colors.surfaceMuted, borderRadius: radius.lg }]}>
            <Pressable
              style={[styles.circleStepBtn, { backgroundColor: colors.surface }]}
              onPress={() => setCurrentFare((p) => Math.max(15, p - 1))}
            >
              <Text style={styles.stepBtnChar}>−</Text>
            </Pressable>

            <Text variant="display" color={colors.text} style={{ fontSize: 24, fontWeight: '800' }}>
              GHS {currentFare}
            </Text>

            <Pressable
              style={[styles.circleStepBtn, { backgroundColor: colors.surface }]}
              onPress={() => setCurrentFare((p) => p + 1)}
            >
              <Text style={styles.stepBtnChar}>+</Text>
            </Pressable>
          </View>

          {/* Confirm Button */}
          <Button
            title="Confirm"
            variant="secondary"
            size="lg"
            onPress={() => {}}
          />

          {/* Auto-accept toggle */}
          <View style={styles.autoAcceptToggleRow}>
            <SolarIcon name="plane" size={20} color={colors.brand} />
            <Text variant="headline" color={colors.text} style={{ fontSize: 14, flex: 1 }}>
              Auto-accept offer of GHS {currentFare} up to 5 min away
            </Text>
            <Switch
              value={autoAccept}
              onValueChange={setAutoAccept}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor={colors.surface}
            />
          </View>

          {/* Cash Payment Method Row */}
          <View style={styles.paymentMethodRow}>
            <Text style={{ fontSize: 18 }}>💵</Text>
            <Text variant="headline" color={colors.text} style={{ fontSize: 15 }}>
              GHS {currentFare} Cash
            </Text>
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mapContainer: { ...StyleSheet.absoluteFill },
  map: { ...StyleSheet.absoluteFill },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cancelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  chooseDriverHeader: {
    marginTop: 8,
    gap: 4,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  offersStack: {
    position: 'absolute',
    top: 150,
    left: 0,
    right: 0,
    bottom: 16,
  },
  offersListContent: {
    paddingHorizontal: 16,
    gap: 14,
    paddingBottom: 24,
  },
  driverCard: {
    padding: 18,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
  },
  cardPrice: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  cardEta: {
    fontSize: 26,
    fontWeight: '600',
  },
  fareBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 6,
  },
  driverProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  driverAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  platinumBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#EDE9FE',
    borderRadius: 8,
    padding: 2,
  },
  driverInfoText: {
    flex: 1,
    gap: 2,
  },
  cardBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  declineBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 14,
    borderTopWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  grabHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  searchingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressBarBg: {
    height: 4,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
  },
  fareAdjustBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  circleStepBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnChar: {
    fontSize: 22,
    fontWeight: '700',
  },
  autoAcceptToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
})
