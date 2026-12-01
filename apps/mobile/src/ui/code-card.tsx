import { Pressable, View } from 'react-native'
import { Icon } from './icon'
import { Text } from './text'
import { colors } from './theme'

const GROUP_SIZE = 3

function grouped(code: string): string {
  const groups: string[] = []
  for (let index = 0; index < code.length; index += GROUP_SIZE) {
    groups.push(code.slice(index, index + GROUP_SIZE))
  }
  return groups.join('  ')
}

/**
 * A short code on a large light card: the code in big primary-coloured digits, grouped in
 * threes, with a small "Share" link underneath.
 */
export function CodeCard({
  label,
  code,
  onShare,
}: {
  label: string
  code: string
  onShare: () => void
}) {
  return (
    <View
      style={{
        alignItems: 'center',
        gap: 12,
        paddingVertical: 28,
        paddingHorizontal: 16,
        borderRadius: 16,
        backgroundColor: colors.primarySoft,
      }}
    >
      <Text variant="caption" tone="muted" style={{ fontWeight: '500', letterSpacing: 0.8 }}>
        {label.toUpperCase()}
      </Text>
      <Text
        variant="display"
        tone="primary"
        align="center"
        style={{ fontSize: 44, lineHeight: 52, letterSpacing: 8, fontWeight: '700' }}
      >
        {grouped(code)}
      </Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Share ${label.toLowerCase()}`}
        onPress={onShare}
        hitSlop={8}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name="share" size={18} color={colors.primary} />
        <Text variant="body" tone="primary" style={{ fontWeight: '500' }}>
          Share code
        </Text>
      </Pressable>
    </View>
  )
}
