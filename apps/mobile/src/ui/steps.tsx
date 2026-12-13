import { View } from 'react-native'
import { Icon } from './icon'
import { Text } from './text'
import { colors } from './theme'

const DOT = 24

/**
 * Horizontal progress through a few labelled steps. The first and last marks sit on the
 * edges, with the line filling the space between them. Steps before `current` are done,
 * `current` is in progress, the rest are upcoming. Use `current = steps.length` for all done.
 */
export function Steps({ steps, current }: { steps: readonly string[]; current: number }) {
  const last = steps.length - 1

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {steps.map((label, index) => {
          const done = index < current
          const active = index === current
          return (
            <View
              key={label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flex: index === 0 ? undefined : 1,
              }}
            >
              {index > 0 ? (
                <View style={{ flex: 1, height: 4, backgroundColor: colors.primary }} />
              ) : null}
              <View
                style={{
                  width: DOT,
                  height: DOT,
                  borderRadius: DOT / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: done ? colors.primary : colors.white,
                  borderWidth: 2,
                  borderColor: colors.primary,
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
            </View>
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {steps.map((label, index) => {
          const align = index === 0 ? 'left' : index === last ? 'right' : 'center'
          return (
            <Text
              key={label}
              variant="caption"
              tone="primary"
              align={align}
              style={index === 0 || index === last ? undefined : { flex: 1 }}
            >
              {label}
            </Text>
          )
        })}
      </View>
    </View>
  )
}
