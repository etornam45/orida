import type { ReactNode } from 'react'
import { View } from 'react-native'
import { type Space, space } from './theme'

export function Stack({ space: gap, children }: { space: Space; children: ReactNode }) {
  return <View style={{ gap: space[gap] }}>{children}</View>
}

export function Row({ space: gap, children }: { space: Space; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[gap] }}>{children}</View>
  )
}
