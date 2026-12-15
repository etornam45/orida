import { formatGhs } from '@orida/shared'
import { View } from 'react-native'
import { Button } from './button'
import { RouteStops } from './route-stops'
import { StatusPill } from './status-pill'
import { Text } from './text'
import { colors, radius } from './theme'

/**
 * The job the rider is in the middle of, pinned to the top of the ride home. Says what to
 * do next (go to pickup, or deliver) and jumps straight back into the job.
 */
export function ActiveJobCard({
  stage,
  from,
  to,
  price,
  onContinue,
}: {
  stage: 'pickup' | 'deliver'
  from: string
  to: string
  price: number
  onContinue: () => void
}) {
  const pickup = stage === 'pickup'
  return (
    <View
      style={{
        gap: 12,
        padding: 12,
        borderRadius: radius,
        borderWidth: 2,
        borderColor: colors.primary,
        backgroundColor: colors.white,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="caption" tone="muted" style={{ fontWeight: '500', letterSpacing: 0.6 }}>
          ACTIVE JOB
        </Text>
        <StatusPill
          icon={pickup ? 'navigation' : 'route'}
          label={pickup ? 'Go to pickup' : 'Out for delivery'}
          tone="active"
        />
      </View>
      <RouteStops from={from} to={to} />
      {/* Pulled out past the card padding so the divider runs edge to edge. */}
      <View style={{ height: 1, marginHorizontal: -12, backgroundColor: colors.hairline }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title" style={{ fontWeight: '500' }}>
          {formatGhs(price)}
        </Text>
        <Button label="Continue" small onPress={onContinue} />
      </View>
    </View>
  )
}
