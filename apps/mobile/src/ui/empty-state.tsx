import type { ReactNode } from 'react'
import { View } from 'react-native'
import { type DuotoneName, IconDuotone } from './icon'
import { Stack } from './stack'
import { Text } from './text'

export function EmptyState({
  icon,
  label,
  action,
}: {
  icon: DuotoneName
  label: string
  action?: ReactNode
}) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Stack space={24}>
        <View style={{ alignItems: 'center' }}>
          <IconDuotone name={icon} />
        </View>
        <Text variant="body" align="center">
          {label}
        </Text>
        {action}
      </Stack>
    </View>
  )
}
