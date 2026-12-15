import { formatGhs } from '@orida/shared'
import { Pressable, View } from 'react-native'
import { type IconName, Icon } from './icon'
import { Text } from './text'
import { colors } from './theme'

// One step of the counter: GHS 1.00, in pesewas.
export const PRICE_STEP_PESEWAS = 100

export function PriceCounter({
  value,
  min,
  max,
  suggested,
  resetLabel = 'Reset to suggested',
  onChange,
  onSoft = false,
}: {
  value: number
  min: number
  max: number
  suggested: number
  resetLabel?: string
  onChange: (value: number) => void
  // The counter sits on a primarySoft card, so the buttons need a lighter face.
  onSoft?: boolean
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <CounterButton
          icon="minus"
          accessibilityLabel="Lower price"
          disabled={value <= min}
          background={onSoft ? colors.primary : undefined}
          onPress={() => onChange(clamp(value - PRICE_STEP_PESEWAS))}
        />
        <Text variant="display" align="center" style={{ minWidth: 176 }}>
          {formatGhs(value)}
        </Text>
        <CounterButton
          icon="plus"
          accessibilityLabel="Raise price"
          disabled={value >= max}
          background={onSoft ? colors.primary : undefined}
          onPress={() => onChange(clamp(value + PRICE_STEP_PESEWAS))}
        />
      </View>
      {value === suggested ? (
        <Text variant="caption" tone="muted" style={{ fontWeight: '500' }}>
          Suggested price
        </Text>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => onChange(suggested)}>
          <Text variant="caption" tone="primary" style={{ fontWeight: '500' }}>
            {`${resetLabel} ${formatGhs(suggested)}`}
          </Text>
        </Pressable>
      )}
    </View>
  )
}

export function CounterButton({
  icon,
  accessibilityLabel,
  disabled,
  onPress,
  size = 56,
  background,
}: {
  icon: IconName
  accessibilityLabel: string
  disabled: boolean
  onPress: () => void
  size?: number
  background?: string
}) {
  const onPrimary = background === colors.primary
  const glyphColor = disabled ? colors.muted : onPrimary ? colors.paper : colors.ink
  const glyphSize = size > 48 ? 24 : 18
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: disabled ? colors.hairline : (background ?? colors.primarySoft),
      }}
    >
      <Icon name={icon} color={glyphColor} size={glyphSize} />
    </Pressable>
  )
}

/** Compact − value + control for small whole-number choices such as minutes. */
export function Stepper({
  value,
  min,
  max,
  step = 1,
  format = String,
  label,
  onChange,
}: {
  value: number
  min: number
  max: number
  step?: number
  format?: (value: number) => string
  label: string
  onChange: (value: number) => void
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text variant="body" tone="muted" style={{ flex: 1 }}>
        {label}
      </Text>
      <CounterButton
        size={40}
        icon="minus"
        accessibilityLabel={`Lower ${label}`}
        disabled={value <= min}
        onPress={() => onChange(clamp(value - step))}
      />
      <Text variant="title" align="center" style={{ minWidth: 72 }}>
        {format(value)}
      </Text>
      <CounterButton
        size={40}
        icon="plus"
        accessibilityLabel={`Raise ${label}`}
        disabled={value >= max}
        onPress={() => onChange(clamp(value + step))}
      />
    </View>
  )
}
