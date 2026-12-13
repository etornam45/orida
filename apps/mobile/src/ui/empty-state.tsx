import type { ReactNode } from 'react'
import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { empty, error, searching } from './illustrations'
import { space } from './theme'
import { Stack } from './stack'
import { Text } from './text'

const ARTS = { empty, error, searching } as const

export type EmptyArt = keyof typeof ARTS

function viewBoxRatio(xml: string): number {
  const box = /viewBox=["']([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)["']/.exec(xml)
  const width = box ? Number(box[3]) : 1
  const height = box ? Number(box[4]) : 1
  if (!width || !height) return 1
  return width / height
}

function StateArt({ name }: { name: EmptyArt }) {
  const xml = ARTS[name].replace(/<svg\b([^>]*)>/, (_, attrs: string) => {
    return `<svg${attrs.replace(/\s(?:width|height)=["'][^"']*["']/g, '')}>`
  })
  const height = 168
  const width = Math.min(280, height * viewBoxRatio(xml))
  return <SvgXml xml={xml} width={width} height={width / viewBoxRatio(xml)} />
}

/** Centered empty or failed list, with an illustration. */
export function EmptyState({
  art = 'empty',
  label,
  action,
}: {
  art?: EmptyArt
  label: string
  action?: ReactNode
}) {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: space[32],
      }}
    >
      <Stack space={24}>
        <View style={{ alignItems: 'center' }}>
          <StateArt name={art} />
        </View>
        <Text variant="body" align="center">
          {label}
        </Text>
        {action ? <View style={{ alignItems: 'center' }}>{action}</View> : null}
      </Stack>
    </View>
  )
}
