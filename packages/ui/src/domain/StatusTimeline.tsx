import React from 'react'
import { View, StyleSheet } from 'react-native'
import { useTheme } from '../theme'
import { Text } from '../primitives/Text'

export type OrderMilestone = 'searching' | 'confirmed' | 'in_transit' | 'delivered'

export interface StatusTimelineProps {
  currentStatus: OrderMilestone
}

const STEPS: { key: OrderMilestone; label: string }[] = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'delivered', label: 'Delivered' },
]

export function StatusTimeline({ currentStatus }: StatusTimelineProps) {
  const { colors } = useTheme()

  const currentIndex =
    currentStatus === 'searching'
      ? -1
      : currentStatus === 'confirmed'
        ? 0
        : currentStatus === 'in_transit'
          ? 1
          : 2

  return (
    <View style={styles.container}>
      {STEPS.map((step, idx) => {
        const isReached = idx <= currentIndex
        return (
          <View key={step.key} style={styles.step}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: isReached ? colors.brand : colors.border,
                },
              ]}
            />
            <Text
              variant="caption"
              style={{
                color: isReached ? colors.text : colors.textMuted,
                fontWeight: isReached ? '700' : '400',
              }}
            >
              {step.label}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
})
