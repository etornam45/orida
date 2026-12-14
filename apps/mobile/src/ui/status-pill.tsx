import { View } from 'react-native'
import { Icon, type IconName } from './icon'
import { Text } from './text'
import { colors } from './theme'

type Tone = 'active' | 'done' | 'ended'

const FACE: Record<Tone, { background: string; color: string }> = {
  active: { background: colors.primarySoft, color: colors.primaryDark },
  done: { background: colors.primaryDark, color: colors.white },
  ended: { background: colors.hairline, color: colors.muted },
}

/** Small rounded status chip: icon plus label, colored by how far along the order is. */
export function StatusPill({ icon, label, tone }: { icon: IconName; label: string; tone: Tone }) {
  const face = FACE[tone]
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 4,
        paddingVertical: 4,
        paddingLeft: 8,
        paddingRight: 12,
        borderRadius: 6,
        backgroundColor: face.background,
      }}
    >
      <Icon name={icon} color={face.color} size={16} />
      <Text variant="caption" style={{ color: face.color, fontWeight: '500' }}>
        {label}
      </Text>
    </View>
  )
}
