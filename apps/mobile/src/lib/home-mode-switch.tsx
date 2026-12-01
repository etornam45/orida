import { router } from 'expo-router'
import { useMode } from '@/lib/session'
import { Button } from '@/ui'

/** One-tap switch between the customer (Send) and rider (Ride) sides of the app. */
export function SwitchModeButton({ to }: { to: 'send' | 'ride' }) {
  const setMode = useMode((state) => state.setMode)

  function onPress() {
    setMode(to)
    router.replace(to === 'ride' ? '/(ride)' : '/(send)')
  }

  return (
    <Button
      label={to === 'ride' ? 'Switch to riders' : 'Switch to User'}
      variant="secondary"
      onPress={onPress}
    />
  )
}
