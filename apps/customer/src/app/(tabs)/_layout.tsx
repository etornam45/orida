import { Tabs } from 'expo-router'
import { StyleSheet } from 'react-native'
import { useTheme, SolarIcon } from '@orida/ui'

export default function TabLayout() {
  const { colors } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: [styles.tabBar, { backgroundColor: colors.tabBg, borderTopColor: colors.tabBorder }],
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <SolarIcon name="home" size={24} color={color} active={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, focused }) => (
            <SolarIcon name="orders" size={24} color={color} active={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <SolarIcon name="profile" size={24} color={color} active={focused} />
          ),
        }}
      />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  tabBar: {
    // height: 60,
    paddingBottom: 8,
    paddingTop: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
})
