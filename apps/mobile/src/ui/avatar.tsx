import { View } from 'react-native'
import { IconDuotone } from './icon'
import { Text } from './text'
import { colors } from './theme'

function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

/** Round avatar showing the person's initials, or a user glyph until they add a name. */
export function Avatar({ name, size = 88 }: { name?: string | null; size?: number }) {
  const letters = initials(name)
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primarySoft,
      }}
    >
      {letters ? (
        <Text
          variant="display"
          tone="primary"
          style={{ fontSize: size * 0.36, lineHeight: size * 0.42 }}
        >
          {letters}
        </Text>
      ) : (
        <IconDuotone name="user" color={colors.primary} size={size * 0.45} />
      )}
    </View>
  )
}
