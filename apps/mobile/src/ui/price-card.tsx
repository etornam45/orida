import { View } from 'react-native'
import { IconDuotone } from './icon'
import { Price } from './price'
import { Text } from './text'
import { borderWidth, colors, iconSize } from './theme'

const BADGE = 40

/** What the customer owes the rider: a wallet badge, the label, and the price on the right. */
export function PriceCard({
  label,
  caption,
  pesewas,
}: {
  label: string
  caption?: string
  pesewas: number
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth,
        borderColor: colors.hairline,
        backgroundColor: colors.white,
      }}
    >
      <View
        style={{
          width: BADGE,
          height: BADGE,
          borderRadius: BADGE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primarySoft,
        }}
      >
        <IconDuotone name="wallet" color={colors.primary} size={iconSize} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="body" style={{ fontWeight: '500' }}>
          {label}
        </Text>
        {caption ? (
          <Text variant="caption" tone="muted">
            {caption}
          </Text>
        ) : null}
      </View>
      <Price pesewas={pesewas} display />
    </View>
  )
}
