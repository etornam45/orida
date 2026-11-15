import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapCanvas } from '@/components/map-canvas'
import { useAuth } from '@/lib/auth'
import { useRiderStore } from '@/lib/rider-store'
import {
  useTheme,
  Text,
  WalletChip,
  RequestCard,
  EmptyState,
} from '@orida/ui'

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
  const { colors, space, radius, shadow } = useTheme()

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
            feePesewas: 200,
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Top Bar: [GH₵12 wallet] Online Switch right */}
      <View style={[styles.topBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <WalletChip
          balancePesewas={wallet.balancePesewas}
          onPress={() => router.push('/wallet')}
        />

        <View style={styles.onlineContainer}>
          <Text variant="headline">{isOnline ? 'Online' : 'Offline'}</Text>
          <Switch
            value={isOnline}
            onValueChange={toggleOnline}
            trackColor={{ false: colors.border, true: colors.brand }}
            thumbColor={colors.surface}
          />
        </View>
      </View>

      {/* Map: rider dot only, requests are a list */}
      <View style={styles.mapContainer}>
        <MapCanvas style={styles.map} />
      </View>

      {/* Draggable handle + request feed */}
      <View
        style={[
          styles.bottomSheet,
          shadow.lifted,
          {
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            borderColor: colors.border,
            padding: space[4],
          },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />

        {!isOnline ? (
          <EmptyState
            title="You're offline"
            description="Go online to see requests nearby in Greater Kumasi."
            actionLabel="Go Online"
            onAction={() => toggleOnline(true)}
          />
        ) : requests.length === 0 ? (
          <EmptyState
            title="3 requests nearby"
            description="Broadcasts within Adum and KNUST will appear here."
          />
        ) : (
          <View style={{ gap: space[3] }}>
            <Text variant="caption" color={colors.textMuted}>
              {requests.length} requests nearby
            </Text>
            <FlatList
              data={requests}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ gap: space[3], paddingBottom: 24 }}
              renderItem={({ item }) => (
                <RequestCard
                  request={{
                    id: item.id,
                    pickupText: item.pickup?.text || 'Kejetia Market',
                    dropoffText: item.dropoff?.text || 'KNUST Main Gate',
                    pricePesewas: item.proposedPrice || 2500,
                    feePesewas: item.feePesewas || 200,
                    distanceKm: 0.8,
                  }}
                  onMakeOffer={() => router.push(`/request/${item.id}`)}
                />
              )}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    zIndex: 10,
  },
  onlineContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mapContainer: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bottomSheet: {
    borderTopWidth: 1,
    maxHeight: '52%',
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
})
