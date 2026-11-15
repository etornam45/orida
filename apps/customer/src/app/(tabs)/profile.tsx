import { useRouter } from 'expo-router'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/lib/auth'
import {
  useTheme,
  Text,
  Button,
  SolarIcon,
} from '@orida/ui'

export default function ProfileScreen() {
  const router = useRouter()
  const { session, signOut } = useAuth()
  const { colors, space, radius } = useTheme()

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        <View style={styles.header}>
          <Text variant="heading">Profile & Settings</Text>
        </View>

        {/* User Card */}
        <View
          style={[
            styles.profileCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: space[4],
            },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: colors.brandMuted, borderRadius: radius.full }]}>
            <Text variant="title" color={colors.brandText}>
              {(session?.user?.fullName || 'Kwame')[0].toUpperCase()}
            </Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text variant="headline">{session?.user?.fullName || 'Kwame Mensah'}</Text>
            <Text variant="small" color={colors.textMuted}>{session?.user?.phone || '+233 24 123 4567'}</Text>
          </View>
        </View>

        {/* Settings Group */}
        <View style={{ gap: space[2] }}>
          <Text variant="caption" color={colors.textMuted}>PREFERENCES</Text>
          <View
            style={[
              styles.menuGroup,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
              },
            ]}
          >
            <Pressable
              style={[styles.menuRow, { borderBottomColor: colors.border }]}
              onPress={() => router.push('/profile/places')}
            >
              <View style={styles.menuLeft}>
                <SolarIcon name="map" size={20} color={colors.text} />
                <Text variant="body">Saved Places</Text>
              </View>
              <Text variant="body" color={colors.textMuted}>›</Text>
            </Pressable>

            <Pressable
              style={[styles.menuRow, { borderBottomColor: colors.border }]}
              onPress={() => router.push('/profile/notifications')}
            >
              <View style={styles.menuLeft}>
                <SolarIcon name="bell" size={20} color={colors.text} />
                <Text variant="body">Notifications</Text>
              </View>
              <Text variant="body" color={colors.textMuted}>›</Text>
            </Pressable>

            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/help')}
            >
              <View style={styles.menuLeft}>
                <SolarIcon name="phone" size={20} color={colors.text} />
                <Text variant="body">Help & Support</Text>
              </View>
              <Text variant="body" color={colors.textMuted}>›</Text>
            </Pressable>
          </View>
        </View>

        {/* Account Actions */}
        <Button
          title="Sign Out"
          variant="secondary"
          size="lg"
          onPress={() => void signOut()}
        />

        <Pressable
          onPress={() => router.push('/profile/delete-account')}
          style={{ alignSelf: 'center', marginTop: space[2] }}
        >
          <Text variant="small" color={colors.danger} style={{ fontWeight: '600' }}>
            Delete Account
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1 },
  header: { marginBottom: 4 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuGroup: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
})
