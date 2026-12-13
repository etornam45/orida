import { Pressable, View } from 'react-native'
import { Icon } from './icon'
import { Text } from './text'
import { borderWidth, colors, radius, space } from './theme'

/** A labelled choice with a short explanation, for forms that are more than a yes/no row. */
export function Option({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string
  detail: string
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[16],
        padding: space[16],
        borderRadius: radius,
        borderWidth,
        borderColor: selected ? colors.primary : colors.hairline,
        backgroundColor: selected ? colors.primarySoft : colors.white,
      }}
    >
      <View style={{ flex: 1, gap: space[4] }}>
        <Text variant="body" style={{ fontWeight: '500' }}>
          {label}
        </Text>
        <Text variant="caption" tone="muted">
          {detail}
        </Text>
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth,
          borderColor: selected ? colors.primary : colors.inactive,
          backgroundColor: selected ? colors.primary : colors.white,
        }}
      >
        {selected ? <Icon name="check" size={14} color={colors.white} /> : null}
      </View>
    </Pressable>
  )
}
