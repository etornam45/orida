import { useRouter } from 'expo-router'
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/lib/auth'
import { colors, radius, spacing, type } from '@/theme'

export default function ProfileScreen() {
  const router = useRouter()
  const { session, signOut } = useAuth()

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void signOut() },
    ])
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={type.heading}>Profile</Text>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(session?.user?.fullName || 'User')[0].toUpperCase()}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{session?.user?.fullName || 'Customer'}</Text>
            <Text style={styles.phone}>{session?.user?.phone || ''}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={type.label}>Settings</Text>
          <View style={styles.menuGroup}>
            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/places')}
            >
              <Text style={styles.menuLabel}>Saved Places</Text>
              <Text style={styles.menuChevron}>›</Text>
            </Pressable>
            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/language')}
            >
              <Text style={styles.menuLabel}>Language (English / Twi)</Text>
              <Text style={styles.menuChevron}>›</Text>
            </Pressable>
            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/notifications')}
            >
              <Text style={styles.menuLabel}>Notifications</Text>
              <Text style={styles.menuChevron}>›</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={type.label}>Support & Legal</Text>
          <View style={styles.menuGroup}>
            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/help')}
            >
              <Text style={styles.menuLabel}>Help & Support</Text>
              <Text style={styles.menuChevron}>›</Text>
            </Pressable>
            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/legal')}
            >
              <Text style={styles.menuLabel}>Terms & Privacy</Text>
              <Text style={styles.menuChevron}>›</Text>
            </Pressable>
            <Pressable
              style={styles.menuRow}
              onPress={() => router.push('/profile/delete-account')}
            >
              <Text style={[styles.menuLabel, styles.dangerText]}>Delete Account</Text>
              <Text style={styles.menuChevron}>›</Text>
            </Pressable>
          </View>
        </View>

        <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, gap: spacing.xl },
  header: { marginBottom: spacing.xs },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.primaryText,
    fontSize: 24,
    fontWeight: '800',
  },
  profileInfo: { gap: 2 },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
  phone: { fontSize: 14, color: colors.textMuted },
  section: { gap: spacing.xs },
  menuGroup: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuLabel: { fontSize: 15, fontWeight: '500', color: colors.text },
  menuChevron: { fontSize: 20, color: colors.textMuted },
  dangerText: { color: colors.danger },
  signOutBtn: {
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  signOutText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
})
