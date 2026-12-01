import { View } from 'react-native'
import { Icon } from './icon'
import { Text } from './text'
import { colors } from './theme'

const DOT = 24

/**
 * Horizontal progress through a few labelled steps. Steps before `current` are done,
 * `current` is in progress, the rest are upcoming. Use `current = steps.length` for all done.
 */
export function Steps({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {steps.map((label, index) => {
        const done = index < current
        const active = index === current
        const lit = done || active
        return (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
              <View
                style={{
                  flex: 1,
                  height: 2,
                  backgroundColor:
                    index === 0 ? 'transparent' : lit ? colors.primary : colors.hairline,
                }}
              />
              <View
                style={{
                  width: DOT,
                  height: DOT,
                  borderRadius: DOT / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: done ? colors.primary : colors.white,
                  borderWidth: 2,
                  borderColor: lit ? colors.primary : colors.hairline,
                }}
              >
                {done ? (
                  <Icon name="check" color={colors.white} size={14} />
                ) : active ? (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.primary,
                    }}
                  />
                ) : null}
              </View>
              <View
                style={{
                  flex: 1,
                  height: 2,
                  backgroundColor:
                    index === steps.length - 1
                      ? 'transparent'
                      : done
                        ? colors.primary
                        : colors.hairline,
                }}
              />
            </View>
            <Text variant="caption" tone={lit ? 'ink' : 'muted'} align="center">
              {label}
            </Text>
          </View>
        )
      })}
    </View>
  )
}
