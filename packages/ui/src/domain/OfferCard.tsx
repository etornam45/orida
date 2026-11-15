import React from 'react'
import { View, StyleSheet, Pressable } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'
import { Button } from '../actions/Button'

export interface OfferView {
  id: string
  riderName: string
  rating: number
  tripsCount: number
  pricePesewas: number
  etaMinutes: number
  remainingSeconds: number
}

export interface OfferCardProps {
  offer: OfferView
  onAccept: (offerId: string) => void
  onCounter: (offerId: string) => void
  disabled?: boolean
}

export function OfferCard({ offer, onAccept, onCounter, disabled = false }: OfferCardProps) {
  const { colors, radius, shadow, space } = useTheme()

  return (
    <View
      style={[
        styles.card,
        shadow.lifted,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: space[4],
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.riderMeta}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: colors.brandMuted, borderRadius: radius.full },
            ]}
          >
            <Text variant="headline" color={colors.brandText}>
              {offer.riderName[0]}
            </Text>
          </View>
          <View>
            <Text variant="headline" color={colors.text}>
              {offer.riderName}
            </Text>
            <Text variant="small" color={colors.textMuted}>
              ★ {offer.rating.toFixed(1)} ({offer.tripsCount})
            </Text>
          </View>
        </View>

        <View style={styles.priceMeta}>
          <Text variant="price" color={colors.text}>
            GH₵{(offer.pricePesewas / 100).toFixed(0)}
          </Text>
          <Text variant="small" color={colors.textMuted}>
            ◔ {offer.remainingSeconds}s
          </Text>
        </View>
      </View>

      <Text variant="small" color={colors.textMuted} style={{ marginTop: space[1] }}>
        {offer.etaMinutes} min to pickup
      </Text>

      <View style={styles.actionsRow}>
        <Button
          title="Counter"
          variant="secondary"
          size="md"
          disabled={disabled}
          onPress={() => onCounter(offer.id)}
          style={{ flex: 1 }}
        />
        <Button
          title="Accept"
          variant="primary"
          size="md"
          disabled={disabled}
          onPress={() => onAccept(offer.id)}
          style={{ flex: 1 }}
        />
      </View>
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
  riderMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceMeta: {
    alignItems: 'flex-end',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
})
