import { Icon, type IconName } from './icon'
import { Row } from './stack'
import { Text } from './text'
import { colors } from './theme'

export function StatusLabel({
  icon,
  label,
  tone = 'ink',
  variant = 'body',
}: {
  icon: IconName
  label: string
  tone?: 'ink' | 'muted'
  variant?: 'body' | 'caption'
}) {
  return (
    <Row space={8}>
      <Icon name={icon} color={colors.inactive} />
      <Text variant={variant} tone={tone}>
        {label}
      </Text>
    </Row>
  )
}
