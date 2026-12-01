import { formatGhs } from '@orida/shared'
import { Text } from './text'

export function Price({ pesewas, display = false }: { pesewas: number; display?: boolean }) {
  const text = Number.isSafeInteger(pesewas) ? formatGhs(pesewas) : 'GHS'
  return (
    <Text variant={display ? 'display' : 'body'} tone={pesewas < 0 ? 'danger' : 'ink'}>
      {text}
    </Text>
  )
}
