import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Icon, type IconName } from './icon'
import { Text } from './text'
import { borderWidth, colors, rowHeight, space } from './theme'

export function ListRow({
  icon,
  label,
  detail,
  value,
  onPress,
  tone = 'ink',
  selected = false,
}: {
  icon?: IconName
  label: string
  detail?: string
  value?: string
  onPress?: () => void
  tone?: 'ink' | 'muted' | 'danger'
  selected?: boolean
}) {
  const glyph = selected ? colors.paper : colors.inactive
  const labelTone = selected ? 'paper' : tone
  const body = (
    <View
      style={{
        minHeight: rowHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[16],
        paddingHorizontal: selected ? space[16] : 0,
        backgroundColor: selected ? colors.primaryDark : colors.paper,
        borderBottomWidth: borderWidth,
        borderBottomColor: colors.hairline,
      }}
    >
      {icon ? <Icon name={icon} color={glyph} /> : null}
      <View style={{ flex: 1, gap: 2, paddingVertical: detail ? space[8] : 0 }}>
        <Text variant="body" tone={labelTone} numberOfLines={1}>
          {label}
        </Text>
        {detail ? (
          <Text variant="caption" tone={selected ? 'paper' : 'muted'}>
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="body" tone={selected ? 'paper' : 'muted'} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
    </View>
  )
  if (!onPress) return body
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {body}
    </Pressable>
  )
}

export function List({ children }: { children: ReactNode }) {
  return <View>{children}</View>
}
