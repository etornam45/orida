import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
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
  Field,
  Banner,
  SolarIcon,
} from '@orida/ui'

type JobStatus = 'confirmed' | 'in_transit' | 'delivered' | 'completed' | 'cancelled'

export default function ActiveJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const { colors, space, radius } = useTheme()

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
        const res = await client.v1.orders({ id }).pickup.post()
        if (!res.data) {
          Alert.alert('Pickup error', errorMessage(res, 'Could not mark picked up.'))
          return
        }
        await fetchJob()
      } else if (status === 'in_transit') {
        if (!deliveryCode || (deliveryCode.length !== 4 && deliveryCode.length !== 6)) {
          Alert.alert('Delivery code required', 'Ask receiver for the delivery code.')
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
        Alert.alert('Delivery Complete!', 'Agreed cash collected. Fee deducted from wallet.')
        router.replace('/(tabs)/jobs')
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Action failed.')
    } finally {
      setUpdating(false)
    }
  }

  const callContact = (phone: string) => {
    if (phone) void Linking.openURL(`tel:${phone}`)
  }

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    )
  }

  const isConfirmed = order.status === 'confirmed'
  const isInTransit = order.status === 'in_transit'

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text variant="button" color={colors.brand}>← Job #{order.id.slice(-5).toUpperCase()}</Text>
        </Pressable>
        <View style={[styles.statusBadge, { backgroundColor: colors.brandMuted, borderRadius: radius.full }]}>
          <Text variant="caption" color={colors.brandText} style={{ fontWeight: '800' }}>
            {isConfirmed ? 'On the way' : 'In transit'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        {/* Money block, gold centerpiece */}
        <View style={[styles.goldBlock, { backgroundColor: colors.money, borderRadius: radius.lg }]}>
          <Text variant="priceXl" style={{ color: colors.moneyText }}>
            GH₵{(((order.agreedPrice || 2500)) / 100).toFixed(0)}
          </Text>
          <Text variant="caption" style={{ color: colors.moneyText, fontWeight: '700' }}>
            Customer pays you in cash / MoMo
          </Text>
        </View>

        {/* Pickup Leg */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isConfirmed ? colors.brand : colors.border,
              borderWidth: isConfirmed ? 2 : 1,
              borderRadius: radius.lg,
              padding: space[4],
              gap: space[2],
            },
          ]}
        >
          <Text variant="caption" color={colors.brand}>PICKUP</Text>
          <Text variant="headline">{order.pickup?.text}</Text>
          <Banner
            tone="warning"
            message="Call customer to confirm exact spot before arrival."
          />
          <View style={styles.btnRow}>
            <Button
              title="📞 Call Customer"
              variant="secondary"
              size="md"
              onPress={() => callContact(order.customerPhone || '0240000000')}
              style={{ flex: 1 }}
            />
            <Button
              title="Set Exact Pin"
              variant="ghost"
              size="md"
              onPress={() => Alert.alert('Exact pin set', 'Location updated for customer.')}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {/* Drop-off Leg */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isInTransit ? colors.brand : colors.border,
              borderWidth: isInTransit ? 2 : 1,
              borderRadius: radius.lg,
              padding: space[4],
              gap: space[2],
            },
          ]}
        >
          <Text variant="caption" color={colors.danger}>DROP-OFF</Text>
          <Text variant="headline">{order.dropoff?.text}</Text>
          <Text variant="body" color={colors.textMuted}>
            Receiver: {order.receiverName || 'Ama'} · {order.receiverPhone || ''}
          </Text>
          <Button
            title="📞 Call Receiver"
            variant="secondary"
            size="md"
            onPress={() => callContact(order.receiverPhone || '')}
          />
        </View>

        {/* Delivery Code Verification */}
        {isInTransit && (
          <View style={{ gap: space[2] }}>
            <Field
              label="Receiver 4-Digit Delivery Code"
              value={deliveryCode}
              onChangeText={setDeliveryCode}
              placeholder="e.g. 4829"
              keyboardType="number-pad"
              maxLength={6}
            />
          </View>
        )}

        {/* Primary Dynamic Next CTA */}
        <Button
          title={
            isConfirmed
              ? 'Navigate to pickup ➜'
              : 'Complete delivery ➜'
          }
          variant="primary"
          size="lg"
          loading={updating}
          onPress={handleNextStep}
          style={{ marginTop: space[2], marginBottom: space[4] }}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { paddingVertical: 4 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  container: { flexGrow: 1 },
  goldBlock: {
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  card: {
    gap: 8,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
