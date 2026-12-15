import { View } from 'react-native'
import { Icon, type IconName } from './icon'
import { Text } from './text'
import { colors } from './theme'

type Tone = 'active' | 'done' | 'ended' | 'cancelled'

const FACE: Record<Tone, { background: string; color: string }> = {
  active: { background: colors.primarySoft, color: colors.primary },
  done: { background: colors.primary, color: colors.white },
  ended: { background: colors.hairline, color: colors.muted },
  cancelled: { background: colors.dangerSoft, color: colors.danger },
}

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
