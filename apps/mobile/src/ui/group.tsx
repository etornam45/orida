import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Icon, type IconName } from './icon'
import { Text } from './text'
import { borderWidth, colors, rowHeight } from './theme'

/** A titled card of settings rows. Rows are separated by a hairline. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      {title ? (
        <Text variant="caption" tone="muted" style={{ fontWeight: '500', letterSpacing: 0.6 }}>
          {title.toUpperCase()}
        </Text>
      ) : null}
      <View
        style={{
          gap: borderWidth,
          borderRadius: 16,
          borderWidth,
          borderColor: colors.hairline,
          backgroundColor: colors.hairline,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
    </View>
  )
}

/** Free-form content inside a Group: a white padded cell instead of an icon row. */
export function GroupItem({ children }: { children: ReactNode }) {
  return <View style={{ padding: 12, backgroundColor: colors.white }}>{children}</View>
}

export function GroupRow({
  icon,
  label,
  value,
  tone = 'ink',
  trailing,
  onPress,
}: {
  icon: IconName
  label: string
  value?: string | null
  tone?: 'ink' | 'danger'
  trailing?: ReactNode
  onPress?: () => void
}) {
  const content = (pressed: boolean) => (
    <View
      style={{
        minHeight: rowHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingHorizontal: 16,
        backgroundColor: pressed ? (tone === 'danger' ? colors.dangerSoft : colors.primarySoft) : (tone === 'danger' ? `${colors.danger}14` : colors.white),
      }}
    >
      <Icon name={icon} color={tone === 'danger' ? colors.danger : colors.inactive} />
      <Text variant="body" tone={tone} style={{ flex: 1, minWidth: 0 }} numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <Text variant="body" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </Text>
      ) : null}
      {trailing ? <View style={{ flexShrink: 0, alignSelf: 'center' }}>{trailing}</View> : null}
    </View>
  )
  if (!onPress) return content(false)
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {({ pressed }) => content(pressed)}
    </Pressable>
  )
}
