import { Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fonts, TabIcon, tabScreenOptions } from '@/ui'

export default function SendTabs() {
  const insets = useSafeAreaInsets()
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
          title: 'Send',
          tabBarIcon: ({ color }) => <TabIcon name="navigationFilled" color={color} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color }) => <TabIcon name="package" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <TabIcon name="squareUser" color={color} />,
        }}
      />
    </Tabs>
  )
}
