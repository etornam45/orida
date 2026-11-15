import React from 'react'
import { View, type ViewProps, type DimensionValue } from 'react-native'
import { space } from '../theme/tokens'

type SpaceKey = keyof typeof space

export interface StackProps extends ViewProps {
  gap?: SpaceKey | number
  align?: 'flex-start' | 'center' | 'flex-end' | 'stretch'
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around'
}

export function Stack({ gap = 0, align, justify, style, children, ...props }: StackProps) {
  const gapValue = typeof gap === 'number' ? gap : space[gap]
  return (
    <View
      style={[
        {
          flexDirection: 'column',
          gap: gapValue,
          alignItems: align,
          justifyContent: justify,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  )
}

export interface RowProps extends ViewProps {
  gap?: SpaceKey | number
  align?: 'flex-start' | 'center' | 'flex-end' | 'stretch'
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around'
}

export function Row({ gap = 0, align = 'center', justify, style, children, ...props }: RowProps) {
  const gapValue = typeof gap === 'number' ? gap : space[gap]
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          gap: gapValue,
          alignItems: align,
          justifyContent: justify,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  )
}

export interface SpacerProps {
  size?: SpaceKey | number
  horizontal?: boolean
}

export function Spacer({ size = 4, horizontal = false }: SpacerProps) {
  const val = typeof size === 'number' ? size : space[size]
  return <View style={horizontal ? { width: val } : { height: val }} />
}
