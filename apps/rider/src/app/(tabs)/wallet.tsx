import { useRouter } from 'expo-router'
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRiderStore } from '@/lib/rider-store'
import { colors, radius, spacing, type } from '@/theme'

interface LedgerEntry {
  id: string
  title: string
  amountPesewas: number
  createdAt: string
  type: 'fee' | 'topup' | 'reversed'
}

const MOCK_LEDGER: LedgerEntry[] = [
  { id: '1', title: 'Fee: Order K7F2Q', amountPesewas: -200, createdAt: 'Today, 2:15 PM', type: 'fee' },
  { id: '2', title: 'Admin Cash Top-up', amountPesewas: 1000, createdAt: 'Today, 11:30 AM', type: 'topup' },
  { id: '3', title: 'Fee reversed: Order J8B1C', amountPesewas: 200, createdAt: 'Yesterday', type: 'reversed' },
]

export default function RiderWalletScreen() {
  const router = useRouter()
  const wallet = useRiderStore((s) => s.wallet)
  const isNegative = wallet.balancePesewas < 0

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={type.heading}>Wallet</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Current Balance</Text>
          <Text
            style={[
              styles.balanceAmount,
              isNegative && styles.balanceNegative,
            ]}
          >
            GH₵ {(wallet.balancePesewas / 100).toFixed(2)}
          </Text>
          <Text style={styles.availableText}>
            Available GH₵ {(wallet.availablePesewas / 100).toFixed(2)} (limit{' '}
            {(wallet.creditLimitPesewas / 100).toFixed(0)})
          </Text>
          <Pressable
            style={styles.topupBtn}
            onPress={() =>
              Alert.alert('Top Up', 'Contact Kumasi Admin Hub for cash top-up or select MoMo option.')
            }
          >
            <Text style={styles.topupBtnText}>Top up</Text>
          </Pressable>
        </View>

        {/* Warning if balance is negative */}
        {isNegative && (
          <View style={styles.oweNotice}>
            <Text style={styles.oweText}>
              ⚠ You owe GH₵ {Math.abs(wallet.balancePesewas / 100).toFixed(2)}. Pay by Tuesday.
            </Text>
          </View>
        )}

        {/* History */}
        <View style={styles.section}>
          <Text style={type.label}>Transaction History</Text>
          <View style={styles.ledgerList}>
            {MOCK_LEDGER.map((item) => {
              const isPositive = item.amountPesewas > 0
              return (
                <View key={item.id} style={styles.ledgerRow}>
                  <View style={styles.rowInfo}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowDate}>{item.createdAt}</Text>
                  </View>
                  <Text
                    style={[
                      styles.rowAmount,
                      isPositive ? styles.amountPositive : styles.amountNegative,
                    ]}
                  >
                    {isPositive ? '+' : ''}GH₵ {(item.amountPesewas / 100).toFixed(2)}
                  </Text>
                </View>
              )
            })}
          </View>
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
  container: { padding: spacing.lg, gap: spacing.md },
  balanceCard: {
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: spacing.xs,
  },
  balanceLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  balanceAmount: { fontSize: 34, fontWeight: '800', color: colors.text },
  balanceNegative: { color: colors.danger },
  availableText: { fontSize: 13, color: colors.textMuted },
  topupBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    marginTop: spacing.md,
  },
  topupBtnText: { color: colors.primaryText, fontWeight: '700', fontSize: 15 },
  oweNotice: {
    backgroundColor: '#FEE2E2',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  oweText: { color: colors.danger, fontWeight: '700', fontSize: 13, textAlign: 'center' },
  section: { gap: spacing.xs, marginTop: spacing.sm },
  ledgerList: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowInfo: { gap: 2 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  rowDate: { fontSize: 12, color: colors.textMuted },
  rowAmount: { fontSize: 15, fontWeight: '700' },
  amountPositive: { color: colors.primary },
  amountNegative: { color: colors.text },
})
