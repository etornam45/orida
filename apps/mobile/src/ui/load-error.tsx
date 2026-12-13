import { Button } from './button'
import { EmptyState } from './empty-state'

/** Shown in place of content that failed to load, centered, with a way to try again. */
export function LoadError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <EmptyState
      art="error"
      label={label}
      action={<Button label="Try again" variant="secondary" onPress={onRetry} />}
    />
  )
}
