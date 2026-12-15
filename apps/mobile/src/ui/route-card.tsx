import { Pressable, TextInput, View } from 'react-native'
import { type DuotoneName, IconDuotone } from './icon'
import { type Coordinates, NavigateButton } from './navigate-button'
import { Text } from './text'
import { borderWidth, colors, fonts, iconSize, type } from './theme'

const BADGE = 40
const CONNECTOR_WIDTH = 2
const CONNECTOR_HEIGHT = 16

/**
 * From / To summary for a trip. Pickup uses the package icon and drop-off uses the
 * open package icon, joined by a connector line.
 */
export function RouteCard({
  from,
  to,
  fromPlaceholder = 'Choose a pickup',
  toPlaceholder = 'Choose a drop-off',
  onPressFrom,
  onPressTo,
  fromPoint,
  toPoint,
}: {
  from?: string | null
  to?: string | null
  // Coordinates add a button on that stop that opens it in the maps app.
  fromPoint?: Coordinates
  toPoint?: Coordinates
  fromPlaceholder?: string
  toPlaceholder?: string
  onPressFrom?: () => void
  onPressTo?: () => void
}) {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderWidth,
        borderColor: colors.hairline,
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 16,
      }}
    >
      <Stop
        icon="package"
        label="From"
        text={from}
        placeholder={fromPlaceholder}
        onPress={onPressFrom}
        point={fromPoint}
        mapLabel="Open pickup in maps"
      />
      <View
        style={{
          width: CONNECTOR_WIDTH,
          height: CONNECTOR_HEIGHT,
          marginLeft: BADGE / 2 - CONNECTOR_WIDTH / 2,
          backgroundColor: colors.primary,
          opacity: 0.35,
        }}
      />
      <Stop
        icon="packageOpen"
        label="To"
        text={to}
        placeholder={toPlaceholder}
        onPress={onPressTo}
        point={toPoint}
        mapLabel="Open drop-off in maps"
      />
    </View>
  )
}

/**
 * From / To as one search control. The To row is a text field when `onChangeTo` is set,
 * and a button otherwise.
 */
export function RouteSearch({
  from,
  onPressFrom,
  to,
  toPlaceholder,
  onChangeTo,
  onPressTo,
  autoFocus,
}: {
  from: string
  onPressFrom?: () => void
  to?: string | null
  toPlaceholder: string
  onChangeTo?: (value: string) => void
  onPressTo?: () => void
  autoFocus?: boolean
}) {
  return (
    <View
      style={{
        backgroundColor: colors.primarySoft,
        borderRadius: 12,
        paddingVertical: 4,
        paddingHorizontal: 4,
      }}
    >
      <FromRow from={from} onPress={onPressFrom} />
      <View
        style={{
          height: 1,
          marginLeft: 12 + iconSize + 12,
          backgroundColor: colors.hairline,
        }}
      />
      {onChangeTo ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 8,
            paddingHorizontal: 12,
          }}
        >
          <IconDuotone name="search" color={colors.primary} size={iconSize} />
          <TextInput
            value={to ?? ''}
            onChangeText={onChangeTo}
            placeholder={toPlaceholder}
            placeholderTextColor={colors.muted}
            autoFocus={autoFocus}
            autoCorrect={false}
            returnKeyType="search"
            style={{
              flex: 1,
              color: colors.ink,
              fontSize: type.body.fontSize,
              fontFamily: fonts.regular,
              paddingVertical: 0,
            }}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={to || toPlaceholder}
          onPress={onPressTo}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 8,
            paddingHorizontal: 12,
          }}
        >
          <IconDuotone name="search" color={colors.primary} size={iconSize} />
          <Text variant="body" tone={to ? 'ink' : 'muted'} numberOfLines={1} style={{ flex: 1 }}>
            {to || toPlaceholder}
          </Text>
        </Pressable>
      )}
    </View>
  )
}

function FromRow({ from, onPress }: { from: string; onPress?: () => void }) {
  const row = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
      }}
    >
      <IconDuotone name="package" color={colors.primary} size={iconSize} />
      <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>
        {from}
      </Text>
    </View>
  )
  if (!onPress) return row
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Change From" onPress={onPress}>
      {row}
    </Pressable>
  )
}

function Stop({
  icon,
  label,
  text,
  placeholder,
  onPress,
  point,
  mapLabel,
}: {
  icon: DuotoneName
  label: string
  text?: string | null
  placeholder: string
  onPress?: () => void
  point?: Coordinates
  mapLabel: string
}) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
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
        <IconDuotone name={icon} color={colors.primary} size={iconSize} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <Text variant="body" tone={text ? 'ink' : 'muted'} numberOfLines={1}>
          {text || placeholder}
        </Text>
      </View>
      {point && text ? <NavigateButton point={point} label={mapLabel} /> : null}
    </View>
  )
  if (!onPress) return body
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Change ${label}`} onPress={onPress}>
      {body}
    </Pressable>
  )
}
