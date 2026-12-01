import { formatGhs } from '@orida/shared'
import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { Button } from './button'
import { Icon, IconDuotone } from './icon'
import { Text } from './text'
import { borderWidth, colors, iconSize } from './theme'

const AVATAR = 40

/**
 * A rider's offer, shown floating over the map above the sheet. Slides up and fades in
 * the first time it appears so new offers are noticeable.
 */
export function OfferCard({
  name,
  etaMinutes,
  price,
  accepting,
  disabled,
  onAccept,
  onCounter,
}: {
  name: string
  etaMinutes: number | null
  price: number
  accepting?: boolean
  disabled?: boolean
  onAccept: () => void
  onCounter: () => void
}) {
  const enter = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 260, useNativeDriver: true }).start()
  }, [enter])

  return (
    <Animated.View
      style={{
        gap: 12,
        padding: 12,
        borderRadius: 16,
        borderWidth,
        borderColor: colors.hairline,
        backgroundColor: colors.white,
        shadowColor: colors.ink,
        shadowOpacity: 0.1,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
        ],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: AVATAR,
            height: AVATAR,
            borderRadius: AVATAR / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primarySoft,
          }}
        >
          <IconDuotone name="user" color={colors.primary} size={iconSize} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" numberOfLines={1} style={{ fontWeight: '500' }}>
            {name}
          </Text>
          {etaMinutes ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="clock" size={16} />
              <Text variant="caption" tone="muted">{`${etaMinutes} min away`}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="title" style={{ fontWeight: '500' }}>
          {formatGhs(price)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Counter" variant="secondary" flex disabled={disabled} onPress={onCounter} />
        <Button
          label={accepting ? 'Accepting' : 'Accept'}
          flex
          disabled={disabled}
          onPress={onAccept}
        />
      </View>
    </Animated.View>
  )
}
