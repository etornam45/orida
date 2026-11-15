import { StyleSheet, View } from 'react-native'
import { useTheme, Text, Screen } from '@orida/ui'

export default function RiderEarningsScreen() {
  const { colors, space, radius } = useTheme()

  return (
    <Screen edges={['top']} backgroundColor={colors.surface}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text variant="heading" color={colors.text}>Earnings</Text>
      </View>
      <View style={[styles.container, { padding: space[4], gap: space[4] }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: space[6] }]}>
          <Text variant="body" color={colors.textMuted}>Today's Earnings</Text>
          <Text variant="priceXl" color={colors.money} style={{ marginVertical: space[1] }}>
            GH₵ 145.00
          </Text>
          <Text variant="small" color={colors.textMuted}>6 completed trips in Greater Kumasi</Text>
        </View>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  container: { flex: 1 },
  card: {
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
})
