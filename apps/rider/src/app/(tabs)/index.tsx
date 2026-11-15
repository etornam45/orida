import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import { useRiderStore } from '@/lib/rider-store'
import { colors, radius, spacing, type } from '@/theme'

interface AvailableRequest {
  id: string
  pickup: { text: string; lat: number; lng: number }
  dropoff: { text: string; lat: number; lng: number }
  proposedPrice?: number
  packageSize: string
  distanceM: number
  feePesewas: number
}

export default function RiderHomeScreen() {
  const router = useRouter()
  const { client } = useAuth()
  const isOnline = useRiderStore((s) => s.isOnline)
  const setIsOnline = useRiderStore((s) => s.setIsOnline)
  const wallet = useRiderStore((s) => s.wallet)
  const [requests, setRequests] = useState<AvailableRequest[]>([])

  const canGoOnline = wallet.availablePesewas >= 0

  const toggleOnline = (value: boolean) => {
    if (value && !canGoOnline) {
      Alert.alert('Top up required', 'Your wallet balance is low. Top up to go online and receive jobs.')
      return
    }
    setIsOnline(value)
  }

  const fetchRequests = useCallback(async () => {
    if (!isOnline) {
      setRequests([])
      return
    }
    try {
      const res = await client.v1.rider.orders.available.get({
        query: { limit: 10 },
      })
      if (res.data && Array.isArray(res.data)) {
        setRequests(
          res.data.map((item: any) => ({
            id: item.id,
            pickup: item.pickup,
            dropoff: item.dropoff,
            proposedPrice: item.proposedPrice || 2500,
            packageSize: item.packageSize || 'small',
            distanceM: 3500,
            feePesewas: 200, // Fee if confirmed
          })),
        )
      }
    } catch {
      // offline / idle
    }
  }, [client, isOnline])

  useEffect(() => {
    void fetchRequests()
    const timer = setInterval(fetchRequests, 5000)
    return () => clearInterval(timer)
  }, [fetchRequests])

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Top Bar: Wallet chip on left, Online switch on right */}
      <View style={styles.topBar}>
        <Pressable
          style={styles.walletChip}
          onPress={() => router.push('/wallet')}
        >
          <Text style={styles.walletText}>
            GH₵ {(wallet.balancePesewas / 100).toFixed(2)} wallet
          </Text>
        </Pressable>

        <View style={styles.onlineContainer}>
          <Text style={styles.onlineLabel}>{isOnline ? 'Online' : 'Offline'}</Text>
          <Switch
            value={isOnline}
            onValueChange={toggleOnline}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>
      </View>

      {/* Map View */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Draggable bottom sheet of requests */}
      <View style={styles.bottomSheet}>
        <View style={styles.handle} />
        {!isOnline ? (
          <View style={styles.offlineBox}>
            <Text style={styles.offlineTitle}>You are offline</Text>
            <Text style={styles.offlineDesc}>
              Switch to Online above to receive delivery requests nearby in Kumasi.
            </Text>
          </View>
        ) : requests.length === 0 ? (
          <View style={styles.offlineBox}>
            <Text style={styles.offlineTitle}>Looking for requests nearby...</Text>
            <Text style={styles.offlineDesc}>
              Incoming package delivery requests within your zone will pop up here.
            </Text>
          </View>
        ) : (
          <View style={styles.feedContainer}>
            <Text style={type.label}>{requests.length} requests nearby</Text>
            <FlatList
              data={requests}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <View style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.priceTag}>
                      GH₵ {((item.proposedPrice || 2500) / 100).toFixed(0)}
                    </Text>
                    <Text style={styles.distanceBadge}>0.8 km away</Text>
                  </View>
                  <Text style={styles.feeNotice}>
                    Fee if confirmed: GH₵ {(item.feePesewas / 100).toFixed(2)}
                  </Text>
                  <View style={styles.routeBox}>
                    <Text style={styles.routePoint} numberOfLines={1}>
                      ● {item.pickup?.text || 'Pickup point'}
                    </Text>
                    <Text style={styles.routePoint} numberOfLines={1}>
                      ■ {item.dropoff?.text || 'Drop-off point'}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.offerBtn}
                    onPress={() => router.push(`/request/${item.id}`)}
                  >
                    <Text style={styles.offerBtnText}>Make an offer</Text>
                  </Pressable>
                </View>
              )}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    zIndex: 10,
  },
  walletChip: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  walletText: { fontSize: 13, fontWeight: '700', color: colors.text },
  onlineContainer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  onlineLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  mapContainer: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bottomSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    maxHeight: '50%',
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  offlineBox: { alignItems: 'center', padding: spacing.xl, gap: spacing.xs },
  offlineTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  offlineDesc: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  feedContainer: { gap: spacing.sm },
  list: { gap: spacing.md, paddingBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceTag: { fontSize: 20, fontWeight: '800', color: colors.text },
  distanceBadge: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  feeNotice: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  routeBox: { marginVertical: 4, gap: 2 },
  routePoint: { fontSize: 13, color: colors.text },
  offerBtn: {
    backgroundColor: colors.primary,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  offerBtnText: { color: colors.primaryText, fontWeight: '700', fontSize: 14 },
})
