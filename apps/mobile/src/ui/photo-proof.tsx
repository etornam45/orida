import { Image, Pressable, View } from 'react-native'
import { Icon } from './icon'
import { Text } from './text'
import { borderWidth, colors } from './theme'

const HEIGHT = 320

/**
 * Tap-to-capture box for proof photos. Empty it invites a photo; once taken it shows a
 * preview with a Retake chip.
 */
export function PhotoProof({
  uri,
  label,
  hint,
  onPress,
  disabled,
}: {
  uri: string | null
  label: string
  hint?: string
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={uri ? `Retake: ${label}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: HEIGHT,
        borderRadius: 12,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderWidth,
        borderColor: uri ? colors.hairline : colors.primary,
        borderStyle: uri ? 'solid' : 'dashed',
        backgroundColor: pressed ? colors.primarySoft : colors.white,
      })}
    >
      {uri ? (
        <>
          <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          <View
            style={{
              position: 'absolute',
              right: 8,
              bottom: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 6,
              backgroundColor: colors.white,
            }}
          >
            <Icon name="camera" size={16} color={colors.primary} />
            <Text variant="caption" tone="primary" style={{ fontWeight: '500' }}>
              Retake
            </Text>
          </View>
        </>
      ) : (
        <>
          <Icon name="camera" size={40} color={colors.primary} />
          <Text variant="body" tone="primary" style={{ fontWeight: '500' }}>
            {label}
          </Text>
          {hint ? (
            <Text variant="caption" tone="muted" align="center">
              {hint}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  )
}
