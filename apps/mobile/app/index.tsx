import { useQuery } from '@tanstack/react-query'
import { Redirect, router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { listOrders } from '@/lib/api'
import { isActiveOrder } from '@/lib/order-status'
import { queryKeys } from '@/lib/query'
import { useMode, useSession } from '@/lib/session'
import { useMe } from '@/lib/use-data'

export default function Index() {
  const hydrated = useSession((state) => state.hydrated)
  const modeHydrated = useMode((state) => state.hydrated)
  const session = useSession((state) => state.session)
  const mode = useMode((state) => state.mode)
  const setMode = useMode((state) => state.setMode)
  const me = useMe()
  const approved = me.data?.rider?.status === 'approved'
  const riding = mode === 'ride' && approved
  const registered = Boolean(me.data?.fullName)
  const needsName = Boolean(me.data && !me.data.fullName)
  const opened = useRef(false)

  useEffect(() => {
    if (mode === 'ride' && me.data && !approved) setMode('send')
  }, [approved, me.data, mode, setMode])

  // On launch, look for something already in progress on the side the user is using.
  const active = useQuery({
    queryKey: queryKeys.orders(riding ? 'jobs' : 'sent'),
    enabled: Boolean(session && registered && hydrated && modeHydrated),
    queryFn: () => listOrders({ scope: riding ? 'jobs' : 'sent', limit: 30 }),
  })
  // Wait for a fresh answer so a cached, finished order never pulls the user back in.
  const checking = active.isFetching
  const current = active.data?.find((order) =>
    riding
      ? order.status === 'confirmed' || order.status === 'in_transit'
      : isActiveOrder(order.status),
  )

  // Also true when the profile could not be loaded: the user still gets home, just without
  // the jump into an active order.
  const ready =
    hydrated && modeHydrated && Boolean(session) && !me.isLoading && !needsName && !checking
  const home = riding ? '/(ride)' : '/(send)'

  useEffect(() => {
    if (!ready || opened.current) return
    opened.current = true
    router.replace(home)
    if (!current) return
    // Home goes underneath so Back from the active screen lands somewhere sensible.
    if (riding) {
      router.push({ pathname: '/job/[id]', params: { id: current.id } })
      return
    }
    router.push({
      pathname: current.status === 'searching' ? '/order/[id]' : '/order/[id]/track',
      params: { id: current.id },
    })
  }, [ready, home, current, riding])

  if (!hydrated || !modeHydrated) return null
  if (!session) return <Redirect href="/(auth)/phone" />
  if (me.isLoading) return null
  if (needsName) return <Redirect href="/(auth)/register" />
  return null
}
