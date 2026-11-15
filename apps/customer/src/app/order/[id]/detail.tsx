import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { client } = useAuth()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchOrder = useCallback(async () => {
    try {
      const res = await client.v1.orders({ id }).get()
      if (res.data) setOrder(res.data)
    } finally {
      setLoading(false)
    }
  }, [client, id])

  useEffect(() => {
    void fetchOrder()
  }, [fetchOrder])

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <Text style={type.heading}>Order #{order.id.slice(-6).toUpperCase()}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <Text style={styles.label}>Status</Text>
            <Text style={styles.statusValue}>{order.status.toUpperCase()}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.label}>Price</Text>
            <Text style={styles.priceValue}>
              GH₵ {((order.finalPrice || order.proposedPrice || 0) / 100).toFixed(2)}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={type.label}>Trip Locations</Text>
          <View style={styles.pointRow}>
            <Text style={styles.dotPickup}>●</Text>
            <Text style={styles.pointText}>{order.pickup?.text}</Text>
          </View>
          <View style={styles.pointRow}>
            <Text style={styles.dotDropoff}>■</Text>
            <Text style={styles.pointText}>{order.dropoff?.text}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={type.label}>Receiver</Text>
          <Text style={styles.infoText}>{order.receiverName} ({order.receiverPhone})</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { marginBottom: spacing.xs },
  backText: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  container: { padding: spacing.lg, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 14, color: colors.textMuted },
  statusValue: { fontSize: 14, fontWeight: '700', color: colors.text },
  priceValue: { fontSize: 16, fontWeight: '800', color: colors.text },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  dotPickup: { color: colors.primary, fontSize: 16 },
  dotDropoff: { color: colors.danger, fontSize: 16 },
  pointText: { fontSize: 14, color: colors.text, flex: 1 },
  infoText: { fontSize: 15, color: colors.text, fontWeight: '600', marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
