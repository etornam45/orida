import { View } from 'react-native'
import { Button } from './button'
import { Stack } from './stack'
import { Text } from './text'

/** Shown in place of content that failed to load, with a way to try again. */
export function LoadError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Stack space={16}>
        <Text variant="body" align="center">
          {label}
        </Text>
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </Stack>
    </View>
  )
}
