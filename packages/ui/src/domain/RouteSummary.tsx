import React from 'react'
import { View, StyleSheet, Pressable } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export interface RouteSummaryProps {
  pickupText: string
  pickupLandmark?: string
  dropoffText: string
  dropoffLandmark?: string
  distanceKm?: number
  onEditPickup?: () => void
  onEditDropoff?: () => void
}

export function RouteSummary({
  pickupText,
  pickupLandmark,
  dropoffText,
  dropoffLandmark,
  distanceKm,
  onEditPickup,
  onEditDropoff,
}: RouteSummaryProps) {
  const { colors, radius, space } = useTheme()

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: space[4],
        },
      ]}
    >
      <Pressable
        onPress={onEditPickup}
        style={styles.pointRow}
        disabled={!onEditPickup}
      >
        <Text style={[styles.dot, { color: colors.brand }]}>●</Text>
        <View style={styles.textContainer}>
          <Text variant="headline" color={colors.text} numberOfLines={1}>
            {pickupText}
          </Text>
          {pickupLandmark ? (
            <Text variant="small" color={colors.textMuted} numberOfLines={1}>
              {pickupLandmark}
            </Text>
          ) : null}
        </View>
        {onEditPickup ? (
          <Text variant="small" color={colors.brand} style={{ fontWeight: '600' }}>
            Edit
          </Text>
        ) : null}
      </Pressable>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <Pressable
        onPress={onEditDropoff}
        style={styles.pointRow}
        disabled={!onEditDropoff}
      >
        <Text style={[styles.dot, { color: colors.danger }]}>■</Text>
        <View style={styles.textContainer}>
          <Text variant="headline" color={colors.text} numberOfLines={1}>
            {dropoffText}
          </Text>
          {dropoffLandmark ? (
            <Text variant="small" color={colors.textMuted} numberOfLines={1}>
              {dropoffLandmark}
            </Text>
          ) : null}
        </View>
        {onEditDropoff ? (
          <Text variant="small" color={colors.brand} style={{ fontWeight: '600' }}>
            Edit
          </Text>
        ) : null}
      </Pressable>

      {distanceKm !== undefined ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.surfaceMuted, borderRadius: radius.full },
          ]}
        >
          <Text variant="caption" color={colors.textMuted}>
            {distanceKm.toFixed(1)} km
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    gap: 10,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dot: {
    fontSize: 16,
  },
  textContainer: {
    flex: 1,
  },
  divider: {
    height: 1,
    marginLeft: 28,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 2,
  },
})
