import { useRouter } from 'expo-router'
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { useRiderStore } from '@/lib/rider-store'
import {
  useTheme,
  Text,
  Button,
  Screen,
  Banner,
} from '@orida/ui'

interface LedgerEntry {
  id: string
  title: string
  amountPesewas: number
  createdAt: string
  type: 'fee' | 'topup' | 'reversed'
}

const MOCK_LEDGER: LedgerEntry[] = [
  { id: '1', title: 'Commission: Order K7F2Q', amountPesewas: -200, createdAt: 'Today, 2:15 PM', type: 'fee' },
  { id: '2', title: 'Admin MoMo Top-up', amountPesewas: 1000, createdAt: 'Today, 11:30 AM', type: 'topup' },
  { id: '3', title: 'Fee reversed: Order J8B1C', amountPesewas: 200, createdAt: 'Yesterday', type: 'reversed' },
]

export default function RiderWalletScreen() {
  const router = useRouter()
  const wallet = useRiderStore((s) => s.wallet)
  const { colors, space, radius } = useTheme()
  const isNegative = wallet.balancePesewas < 0

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text variant="heading" color={colors.text}>Wallet</Text>
      </View>

      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        {/* Balance Card */}
        <View style={[styles.balanceCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
          <Text variant="body" color={colors.textMuted}>Current Balance</Text>
          <Text
            variant="priceXl"
            color={isNegative ? colors.danger : colors.money}
            style={{ marginVertical: space[1] }}
          >
            GH₵ {(wallet.balancePesewas / 100).toFixed(2)}
          </Text>
          <Text variant="small" color={colors.textMuted}>
            Available GH₵ {(wallet.availablePesewas / 100).toFixed(2)} (Credit limit GH₵{' '}
            {(wallet.creditLimitPesewas / 100).toFixed(0)})
          </Text>
          <View style={{ marginTop: space[3], width: '100%' }}>
            <Button
              title="Top up Balance"
              variant="primary"
              size="md"
              onPress={() =>
                Alert.alert('Top Up', 'Contact Kumasi Admin Hub for cash top-up or select Mobile Money.')
              }
            />
          </View>
        </View>

        {/* Warning if balance is negative */}
        {isNegative && (
          <Banner
            tone="danger"
            message={`You owe GH₵ ${Math.abs(wallet.balancePesewas / 100).toFixed(2)}. Pay by Tuesday to stay online.`}
          />
        )}

        {/* History */}
        <View style={{ gap: space[2], marginTop: space[2] }}>
          <Text variant="headline" color={colors.text}>Transaction History</Text>
          <View style={[styles.ledgerList, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
            {MOCK_LEDGER.map((item) => {
              const isPositive = item.amountPesewas > 0
              return (
                <View key={item.id} style={[styles.ledgerRow, { borderBottomColor: colors.border }]}>
                  <View style={styles.rowInfo}>
                    <Text variant="body" color={colors.text} style={{ fontWeight: '600' }}>{item.title}</Text>
                    <Text variant="small" color={colors.textMuted}>{item.createdAt}</Text>
                  </View>
                  <Text
                    variant="headline"
                    color={isPositive ? colors.success : colors.text}
                  >
                    {isPositive ? '+' : ''}GH₵ {(item.amountPesewas / 100).toFixed(2)}
                  </Text>
                </View>
              )
            })}
          </View>
        </View>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  container: { flexGrow: 1 },
  balanceCard: {
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  ledgerList: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowInfo: { gap: 2 },
})
