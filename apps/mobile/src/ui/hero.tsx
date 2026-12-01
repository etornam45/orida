import { View } from 'react-native'
import { type DuotoneName, IconDuotone } from './icon'
import { Text } from './text'
import { colors, space } from './theme'

const MARK = 72

export function Hero({
  icon = 'bike',
  title,
  subtitle,
}: {
  icon?: DuotoneName
  title: string
  subtitle?: string
}) {
  return (
    <View style={{ gap: space[16], paddingTop: space[24], paddingBottom: space[8] }}>
      <View
        style={{
          width: MARK,
          height: MARK,
          borderRadius: MARK / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primarySoft,
        }}
      >
        <IconDuotone name={icon} color={colors.primary} size={40} />
      </View>
      <View style={{ gap: space[8] }}>
        <Text variant="display">{title}</Text>
        {subtitle ? (
          <Text variant="body" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  )
}
