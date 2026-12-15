import { Redirect, Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMe } from '@/lib/use-data'
import { colors, fonts, TabIcon, tabScreenOptions } from '@/ui'

export default function RideTabs() {
  const insets = useSafeAreaInsets()
  const me = useMe()
  if (me.data && me.data.rider?.status !== 'approved') return <Redirect href="/(send)" />

  return (
    <Tabs
      screenOptions={{
        ...tabScreenOptions,
        tabBarStyle: {
          backgroundColor: colors.paper,
          borderTopColor: colors.hairline,
          borderTopWidth: 1,
          elevation: 0,
          shadowOpacity: 0,
          height: 56 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
        },
        tabBarLabelStyle: { fontSize: 13, lineHeight: 16, fontFamily: fonts.regular },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Ride',
          tabBarIcon: ({ color }) => <TabIcon name="bike" color={color} />,
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: 'Jobs',
          tabBarIcon: ({ color }) => <TabIcon name="list" color={color} />,
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Earnings',
          tabBarIcon: ({ color }) => <TabIcon name="receipt" color={color} />,
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color }) => <TabIcon name="wallet" color={color} />,
        }}
      />
    </Tabs>
  )
}
