import React from 'react'
import { View, StyleSheet } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'
import { Button } from '../actions/Button'

export interface RequestView {
  id: string
  pickupText: string
  dropoffText: string
  pricePesewas: number
  feePesewas: number
  distanceKm: number
  isDirectAdmin?: boolean
}

export interface RequestCardProps {
  request: RequestView
  onMakeOffer: (requestId: string) => void
  disabled?: boolean
}

export function RequestCard({ request, onMakeOffer, disabled = false }: RequestCardProps) {
  const { colors, radius, shadow, space } = useTheme()

  return (
    <View
      style={[
        styles.card,
        shadow.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: space[4],
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text variant="price" color={colors.text}>
          GH₵{(request.pricePesewas / 100).toFixed(0)}
        </Text>
        <Text variant="small" color={colors.textMuted}>
          {request.distanceKm.toFixed(1)} km away
        </Text>
      </View>

      <Text variant="caption" color={colors.brandText} style={{ fontWeight: '700' }}>
        Fee if confirmed: GH₵{(request.feePesewas / 100).toFixed(2)}
      </Text>

      <View style={styles.routeContainer}>
        <Text variant="body" color={colors.text} numberOfLines={1}>
          ● {request.pickupText}
        </Text>
        <Text variant="body" color={colors.text} numberOfLines={1}>
          ■ {request.dropoffText}
        </Text>
      </View>

      <Button
        title="Make an offer"
        variant="primary"
        size="md"
        disabled={disabled}
        onPress={() => onMakeOffer(request.id)}
        style={{ marginTop: space[2] }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  routeContainer: {
    marginVertical: 4,
    gap: 4,
  },
})
