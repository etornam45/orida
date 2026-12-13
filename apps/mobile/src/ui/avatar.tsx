import { Image, View } from 'react-native'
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

/** Open Peeps portrait for a person's name. The same name always draws the same face. */
export function portraitUri(name: string | null | undefined): string | null {
  const seed = name?.trim()
  if (!seed) return null
  return `https://api.dicebear.com/11.x/open-peeps/png?skinColor=d08b5b,ae5d29,694d3d&seed=orida-${encodeURIComponent(seed)}&size=256`
}

/** Round avatar. `uri` is a portrait image; otherwise initials, or a user glyph until they add a name. */
export function Avatar({
  name,
  size = 88,
  uri,
}: {
  name?: string | null
  size?: number
  uri?: string | null
}) {
  if (uri) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: colors.primarySoft,
        }}
      >
        <Image source={{ uri }} style={{ width: size, height: size }} />
      </View>
    )
  }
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
