import { Pressable, View } from 'react-native'
import { Text } from './text'
import { borderWidth, colors, controlHeight, radius } from './theme'

export function ModeSwitch<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: readonly [{ value: T; label: string }, { value: T; label: string }]
  onChange: (value: T) => void
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        height: controlHeight,
        borderRadius: radius,
        borderWidth,
        borderColor: colors.hairline,
        overflow: 'hidden',
      }}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? colors.primaryDark : colors.paper,
            }}
          >
            <Text variant="body" tone={active ? 'paper' : 'ink'} style={{ fontWeight: '500' }}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
