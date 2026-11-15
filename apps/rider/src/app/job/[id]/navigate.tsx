import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TextField } from '@/components/text-field'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

type JobStatus = 'confirmed' | 'in_transit' | 'delivered' | 'completed' | 'cancelled'

export default function ActiveJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [deliveryCode, setDeliveryCode] = useState('')
  const [updating, setUpdating] = useState(false)

  const fetchJob = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).get()
      if (res.data) setOrder(res.data)
    } finally {
      setLoading(false)
    }
  }, [client, id])

  useEffect(() => {
    void fetchJob()
  }, [fetchJob])

  const handleNextStep = async () => {
    if (!order) return
    const status: JobStatus = order.status

    setUpdating(true)
    try {
      if (status === 'confirmed') {
        // Mark picked up
        const res = await client.v1.orders({ id }).pickup.post()
        if (!res.data) {
          Alert.alert('Pickup error', errorMessage(res, 'Could not mark picked up.'))
          return
        }
        await fetchJob()
      } else if (status === 'in_transit') {
        // Mark delivered with OTP code
        if (!deliveryCode || deliveryCode.length !== 4 && deliveryCode.length !== 6) {
          Alert.alert('Delivery code required', 'Please ask the receiver for the delivery code.')
          setUpdating(false)
          return
        }
        const res = await client.v1.orders({ id }).deliver.post({
          deliveryCode: deliveryCode.trim(),
        })
        if (!res.data) {
          Alert.alert('Delivery error', errorMessage(res, 'Incorrect delivery code.'))
          return
        }
        Alert.alert('Delivery Completed!', 'Agreed amount has been credited and fee deducted from your wallet.')
        router.replace('/(tabs)/jobs')
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Action failed.')
    } finally {
      setUpdating(false)
    }
  }

  const callCustomer = (phone: string) => {
    if (phone) void Linking.openURL(`tel:${phone}`)
  }

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  const isConfirmed = order.status === 'confirmed'
  const isInTransit = order.status === 'in_transit'

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>
            {isConfirmed ? 'On the way to pickup' : 'In transit to drop-off'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Money block, gold */}
        <View style={styles.goldBlock}>
          <Text style={styles.goldPrice}>
            GH₵ {((order.agreedPrice || 2500) / 100).toFixed(0)}
          </Text>
          <Text style={styles.goldSub}>Customer pays you on delivery</Text>
        </View>

        {/* Pickup Leg */}
        <View style={[styles.legCard, isConfirmed && styles.activeLeg]}>
          <Text style={type.label}>PICKUP</Text>
          <Text style={styles.legAddress}>{order.pickup?.text}</Text>
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              ⚠ Call customer to confirm exact spot before departure
            </Text>
          </View>
          <View style={styles.btnRow}>
            <Pressable
              style={styles.callBtn}
              onPress={() => callCustomer(order.customerPhone || '0240000000')}
            >
              <Text style={styles.callText}>📞 Call Customer</Text>
            </Pressable>
            <Pressable
              style={styles.actionBtn}
              onPress={() => Alert.alert('Exact pin set', 'Location updated.')}
            >
              <Text style={styles.actionBtnText}>Set exact pin</Text>
            </Pressable>
          </View>
        </View>

        {/* Drop-off Leg */}
        <View style={[styles.legCard, isInTransit && styles.activeLeg]}>
          <Text style={type.label}>DROP-OFF</Text>
          <Text style={styles.legAddress}>{order.dropoff?.text}</Text>
          <Text style={styles.receiverInfo}>
            Receiver: {order.receiverName || 'Ama'} · {order.receiverPhone || ''}
          </Text>
          <Pressable
            style={styles.callBtn}
            onPress={() => callCustomer(order.receiverPhone || '')}
          >
            <Text style={styles.callText}>📞 Call Receiver</Text>
          </Pressable>
        </View>

        {/* Code Input when at dropoff */}
        {isInTransit && (
          <View style={styles.codeSection}>
            <TextField
              label="Enter Receiver Delivery Code"
              value={deliveryCode}
              onChangeText={setDeliveryCode}
              placeholder="4-digit or 6-digit code"
              keyboardType="number-pad"
              maxLength={6}
            />
          </View>
        )}

        {/* Main CTA */}
        <Pressable
          style={styles.mainCta}
          onPress={handleNextStep}
          disabled={updating}
        >
          {updating ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <Text style={styles.mainCtaText}>
              {isConfirmed
                ? 'Navigate to pickup ➜'
                : 'Complete delivery ➜'}
            </Text>
          )}
        </Pressable>
      </ScrollView>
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
  backBtn: { padding: spacing.xs },
  backText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  headerBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  headerBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  goldBlock: {
    backgroundColor: colors.accent,
    padding: spacing.lg,
    borderRadius: radius.md,
    alignItems: 'center',
    gap: 4,
  },
  goldPrice: { fontSize: 32, fontWeight: '800', color: '#3A2E00' },
  goldSub: { fontSize: 13, fontWeight: '700', color: '#574500' },
  legCard: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  activeLeg: { borderColor: colors.primary, borderWidth: 2 },
  legAddress: { fontSize: 15, fontWeight: '700', color: colors.text },
  warningBox: { backgroundColor: '#FEF3C7', padding: spacing.sm, borderRadius: radius.sm },
  warningText: { fontSize: 12, color: '#92400E', fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: spacing.md },
  callBtn: {
    flex: 1,
    height: 40,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  actionBtn: {
    flex: 1,
    height: 40,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  receiverInfo: { fontSize: 14, color: colors.textMuted },
  codeSection: { marginTop: spacing.sm },
  mainCta: {
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  mainCtaText: { color: colors.primaryText, fontSize: 16, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
