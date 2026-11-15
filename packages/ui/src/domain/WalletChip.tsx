import React from 'react'
import { View, StyleSheet, Pressable } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export interface WalletChipProps {
  balancePesewas: number
  onPress?: () => void
}

export function WalletChip({ balancePesewas, onPress }: WalletChipProps) {
  const { colors, radius, space } = useTheme()
  const isNegative = balancePesewas < 0

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Wallet balance: GH₵${(balancePesewas / 100).toFixed(2)}`}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: isNegative ? colors.dangerMuted : colors.surfaceMuted,
          borderColor: isNegative ? colors.danger : colors.border,
          borderRadius: radius.full,
          paddingHorizontal: space[3],
        },
      ]}
    >
      <Text
        variant="small"
        style={{
          fontWeight: '700',
          color: isNegative ? colors.dangerText : colors.text,
        }}
      >
        GH₵{(balancePesewas / 100).toFixed(2)} wallet
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: {
    height: 38,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
