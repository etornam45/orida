import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from 'react-native-svg'
import { colors } from './theme'

function viewBoxRatio(xml: string): number {
  const box = /viewBox=["']([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)["']/.exec(xml)
  const width = box ? Number(box[3]) : Number(/\bwidth=["']([\d.]+)/.exec(xml)?.[1] ?? 1)
  const height = box ? Number(box[4]) : Number(/\bheight=["']([\d.]+)/.exec(xml)?.[1] ?? 1)
  if (!width || !height) return 1
  return width / height
}

/** Drop the file's width and height so the viewBox, not those numbers, decides the shape. */
function withoutSize(xml: string): string {
  return xml.replace(/<svg\b([^>]*)>/, (_, attrs: string) => {
    const cleaned = attrs.replace(/\s(?:width|height)=["'][^"']*["']/g, '')
    return `<svg${cleaned}>`
  })
}

/**
 * Shows the upper half of an illustration at its own aspect ratio, fading into
 * the page along the bottom edge.
 */
export function FormArt({ xml, height = 132 }: { xml: string; height?: number }) {
  const [width, setWidth] = useState(0)
  const ratio = viewBoxRatio(xml)
  const maxWidth = width * 0.78
  // Wide scenes fit in the frame. Tall ones are drawn at twice the frame so the upper half fills it.
  let drawHeight = ratio > 1 ? height : height * 2
  let drawWidth = drawHeight * ratio
  if (maxWidth > 0 && drawWidth > maxWidth) {
    drawWidth = maxWidth
    drawHeight = maxWidth / ratio
  }
  const visibleHeight = Math.min(drawHeight, height)
  const edge = Math.min(44, drawWidth * 0.22, visibleHeight * 0.34)

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height, overflow: 'hidden', alignItems: 'center' }}
    >
      {width > 0 ? (
        <SvgXml
          xml={withoutSize(xml)}
          width={drawWidth}
          height={drawHeight}
          preserveAspectRatio="xMidYMin meet"
        />
      ) : null}
      {width > 0 ? (
        <Svg
          width={drawWidth}
          height={visibleHeight}
          style={{ position: 'absolute', top: 0, left: (width - drawWidth) / 2 }}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="formArtBottom" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.paper} stopOpacity="0" />
              <Stop offset="1" stopColor={colors.paper} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect
            x="0"
            y={visibleHeight - edge}
            width={drawWidth}
            height={edge}
            fill="url(#formArtBottom)"
          />
        </Svg>
      ) : null}
    </View>
  )
}
