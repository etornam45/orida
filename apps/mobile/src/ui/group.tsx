import { createContext, type ReactNode, useContext } from 'react'
import { Pressable, View } from 'react-native'
import { Icon, type IconName } from './icon'
import { Text } from './text'
import { borderWidth, colors, rowHeight } from './theme'

type GroupTone = 'ink' | 'danger'

const GroupToneContext = createContext<GroupTone>('ink')

/** A titled card of settings rows. Rows are separated by a hairline. */
export function Group({
  title,
  tone = 'ink',
  children,
}: {
  title?: string
  tone?: GroupTone
  children: ReactNode
}) {
  const border = tone === 'danger' ? colors.dangerHairline : colors.hairline
  return (
    <GroupToneContext.Provider value={tone}>
      <View style={{ gap: 8 }}>
        {title ? (
          <Text
            variant="caption"
            tone={tone === 'danger' ? 'danger' : 'muted'}
            style={{ fontWeight: '500', letterSpacing: 0.6 }}
          >
            {title.toUpperCase()}
          </Text>
        ) : null}
        <View
          style={{
            gap: borderWidth,
            borderRadius: 16,
            borderWidth,
            borderColor: border,
            backgroundColor: border,
            overflow: 'hidden',
          }}
        >
          {children}
        </View>
      </View>
    </GroupToneContext.Provider>
  )
}

/** Free-form content inside a Group: a padded cell instead of an icon row. */
export function GroupItem({ children }: { children: ReactNode }) {
  const groupTone = useContext(GroupToneContext)
  return (
    <View
      style={{
        padding: 12,
        backgroundColor: groupTone === 'danger' ? colors.dangerSoft : colors.white,
      }}
    >
      {children}
    </View>
  )
}

export function GroupRow({
  icon,
  label,
  value,
  tone,
  trailing,
  onPress,
}: {
  icon: IconName
  label: string
  value?: string | null
  tone?: GroupTone
  trailing?: ReactNode
  onPress?: () => void
}) {
  const groupTone = useContext(GroupToneContext)
  const resolvedTone = tone ?? groupTone
  const danger = resolvedTone === 'danger'

  const content = (pressed: boolean) => (
    <View
      style={{
        minHeight: rowHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingHorizontal: 16,
        backgroundColor: pressed
          ? danger
            ? colors.dangerHairline
            : colors.primarySoft
          : danger
            ? colors.dangerSoft
            : colors.white,
      }}
    >
      <Icon name={icon} color={danger ? colors.danger : colors.inactive} />
      <Text variant="body" tone={resolvedTone} style={{ flex: 1, minWidth: 0 }} numberOfLines={1}>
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
