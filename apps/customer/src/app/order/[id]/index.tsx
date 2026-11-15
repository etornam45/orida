import { Redirect, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useAuth } from '@/lib/auth'
import { colors } from '@/theme'

export default function OrderSmartRouter() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { client } = useAuth()
  const [target, setTarget] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function determineRoute() {
      try {
        const res = await client.v1.orders({ id }).get()
        if (!active) return

        if (!res.data) {
          setTarget(`/order/${id}/detail`)
          return
        }

        const status = (res.data as any).status
        switch (status) {
          case 'searching':
            setTarget(`/order/${id}/searching`)
            break
          case 'confirmed':
          case 'in_transit':
            setTarget(`/order/${id}/track`)
            break
          case 'delivered':
            setTarget(`/order/${id}/rate`)
            break
          case 'completed':
          case 'cancelled':
          case 'expired':
          case 'disputed':
          default:
            setTarget(`/order/${id}/detail`)
            break
        }
      } catch {
        if (active) setTarget(`/order/${id}/detail`)
      } finally {
        if (active) setLoading(false)
      }
    }

    void determineRoute()
    return () => {
      active = false
    }
  }, [client, id])

  if (loading || !target) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  return <Redirect href={target as any} />
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
})
