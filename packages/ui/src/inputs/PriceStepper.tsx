import React from 'react'
import { View, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export interface PriceStepperProps {
  valuePesewas: number
  minPesewas: number
  maxPesewas: number
  stepPesewas?: number
  onChange: (valuePesewas: number) => void
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}

export function PriceStepper({
  valuePesewas,
  minPesewas,
  maxPesewas,
  stepPesewas = 100, // 1 GHS step
  onChange,
  disabled = false,
  style,
}: PriceStepperProps) {
  const { colors, radius, space } = useTheme()

  const canDecrement = !disabled && valuePesewas - stepPesewas >= minPesewas
  const canIncrement = !disabled && valuePesewas + stepPesewas <= maxPesewas

  const cedis = (valuePesewas / 100).toFixed(0)

  return (
    <View style={[styles.container, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease price"
        disabled={!canDecrement}
        onPress={() => onChange(valuePesewas - stepPesewas)}
        style={[
          styles.stepBtn,
          {
            backgroundColor: colors.surfaceMuted,
            borderRadius: radius.full,
            opacity: canDecrement ? 1 : 0.3,
          },
        ]}
      >
        <Text style={[styles.stepIcon, { color: colors.text }]}>⊖</Text>
      </Pressable>

      {/* Gold Price Block - Memorable Centerpiece */}
      <View
        style={[
          styles.goldBlock,
          {
            backgroundColor: colors.money,
            borderRadius: radius.lg,
            paddingHorizontal: space[6],
            paddingVertical: space[3],
          },
        ]}
      >
        <Text
          variant="priceXl"
          style={{ color: colors.moneyText, textAlign: 'center' }}
        >
          GH₵{cedis}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase price"
        disabled={!canIncrement}
        onPress={() => onChange(valuePesewas + stepPesewas)}
        style={[
          styles.stepBtn,
          {
            backgroundColor: colors.surfaceMuted,
            borderRadius: radius.full,
            opacity: canIncrement ? 1 : 0.3,
          },
        ]}
      >
        <Text style={[styles.stepIcon, { color: colors.text }]}>⊕</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  stepBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIcon: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 28,
  },
  goldBlock: {
    minWidth: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
