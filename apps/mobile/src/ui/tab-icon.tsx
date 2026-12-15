import { type DuotoneName, IconDuotone } from './icon'
import { colors, iconSize } from './theme'

export function TabIcon({ name, color }: { name: DuotoneName; color: unknown }) {
  return (
    <IconDuotone
      name={name}
      color={typeof color === 'string' ? color : colors.inactive}
      size={iconSize}
    />
  )
}

export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.inactive,
  tabBarHideOnKeyboard: true,
} as const
