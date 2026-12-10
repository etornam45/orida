import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, View } from 'react-native'
import {
  deleteAccount,
  deleteSavedPlace,
  errorText,
  listSavedPlaces,
  logout,
  updateMe,
  updateSavedPlace,
} from '@/lib/api'
import { SwitchModeButton } from '@/lib/home-mode-switch'
import { queryKeys } from '@/lib/query'
import type { SavedPlace } from '@/lib/types'
import { useMe } from '@/lib/use-data'
import {
  Avatar,
  Button,
  colors,
  Group,
  GroupRow,
  Icon,
  IconDuotone,
  Screen,
  Stack,
  StatusPill,
  Text,
  TextField,
} from '@/ui'

const MARK = 48
const PULSE = 72
const PULSE_MS = 2200

function memberSince(iso: string | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return `Member since ${date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`
}

function RiderInviteCard({ rejected }: { rejected: boolean }) {
  const enter = useRef(new Animated.Value(0)).current
  const pulse = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 260, useNativeDriver: true }).start()
  }, [enter])

  useEffect(() => {
    if (rejected) return
    pulse.setValue(0)
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: PULSE_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse, rejected])

  return (
    <Animated.View
      style={{
        gap: 16,
        padding: 16,
        borderRadius: 16,
        borderWidth: rejected ? 0 : 1,
        borderColor: colors.hairline,
        backgroundColor: rejected ? colors.dangerSoft : colors.white,
        overflow: 'visible',
        ...(rejected
          ? null
          : {
              shadowColor: colors.ink,
              shadowOpacity: 0.1,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 4,
            }),
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
        ],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: MARK,
            height: MARK,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'visible',
          }}
        >
          {!rejected ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: PULSE,
                height: PULSE,
                borderRadius: PULSE / 2,
                borderWidth: 2,
                borderColor: colors.primary,
                backgroundColor: colors.primary,
                opacity: pulse.interpolate({
                  inputRange: [0, 0.15, 1],
                  outputRange: [0, 0.28, 0],
                }),
                transform: [
                  {
                    scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
                  },
                ],
              }}
            />
          ) : null}
          <View
            style={{
              width: MARK,
              height: MARK,
              borderRadius: MARK / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.primarySoft,
            }}
          >
            <IconDuotone name="bike" color={colors.primary} size={28} />
          </View>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="title">
            {rejected ? 'Application not approved' : 'Earn as a rider'}
          </Text>
          <Text variant="caption" tone="muted">
            {rejected
              ? 'Check your details and documents, then apply again.'
              : 'Deliver packages and earn on your own time.'}
          </Text>
        </View>
      </View>
      <Button
        label={rejected ? 'Apply again' : 'Become a rider'}
        small={rejected}
        onPress={() => router.push('/become-rider')}
      />
    </Animated.View>
  )
}

export default function ProfileScreen() {
  const me = useMe()
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const user = me.data
  const rider = user?.rider ?? null
  const approved = rider?.status === 'approved'
  const rating = Number(user?.ratingAvg ?? 0)
  const since = memberSince(user?.createdAt)

  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.me })
  const rename = useMutation({
    mutationFn: () => updateMe({ fullName: name.trim() || null }),
    onSuccess: async () => {
      await refresh()
      setEditing(false)
    },
    onError: (cause) => setError(errorText(cause)),
  })
  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => router.replace('/(auth)/phone'),
    onError: (cause) => setError(errorText(cause)),
  })
  const places = useQuery({ queryKey: queryKeys.places, queryFn: listSavedPlaces })
  const [managing, setManaging] = useState<SavedPlace | null>(null)
  const [placeLabel, setPlaceLabel] = useState('')
  const refreshPlaces = () => client.invalidateQueries({ queryKey: queryKeys.places })
  const renamePlace = useMutation({
    mutationFn: (place: SavedPlace) => updateSavedPlace(place.id, { label: placeLabel.trim() }),
    onSuccess: async () => {
      await refreshPlaces()
      setManaging(null)
    },
    onError: (cause) => setError(errorText(cause)),
  })
  const removePlace = useMutation({
    mutationFn: (place: SavedPlace) => deleteSavedPlace(place.id),
    onSuccess: async () => {
      await refreshPlaces()
      setManaging(null)
    },
    onError: (cause) => setError(errorText(cause)),
  })
  const signOut = useMutation({
    mutationFn: logout,
    onSuccess: () => router.replace('/(auth)/phone'),
  })

  function startEditing() {
    setError(null)
    setName(user?.fullName ?? '')
    setEditing(true)
  }

  return (
    <Screen
      tab
      header={false}
      refresh={{ refreshing: me.isRefetching, onRefresh: () => void me.refetch() }}
      footer={approved ? <SwitchModeButton to="ride" /> : undefined}
    >
      <Stack space={24}>
        <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
          <Avatar name={user?.fullName} />
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text variant="display" align="center">
              {user?.fullName || 'Add your name'}
            </Text>
            <Text variant="body" tone="muted">
              {user?.phone ?? ''}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            {user && user.ratingCount > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="star" color={colors.primary} size={16} />
                <Text variant="caption">{`${rating.toFixed(1)} · ${user.ratingCount} ${
                  user.ratingCount === 1 ? 'rating' : 'ratings'
                }`}</Text>
              </View>
            ) : null}
            {since ? (
              <Text variant="caption" tone="muted">
                {since}
              </Text>
            ) : null}
          </View>
        </View>

        {editing ? (
          <Stack space={8}>
            <TextField
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              autoFocus
              autoCapitalize="words"
              maxLength={120}
              returnKeyType="done"
              onSubmitEditing={() => rename.mutate()}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Cancel" variant="quiet" flex onPress={() => setEditing(false)} />
              <Button
                label="Save"
                flex
                disabled={rename.isPending}
                onPress={() => rename.mutate()}
              />
            </View>
          </Stack>
        ) : null}

        {!rider || rider.status === 'rejected' ? (
          <RiderInviteCard rejected={rider?.status === 'rejected'} />
        ) : null}

        {rider && !approved ? (
          <Group title="Rider">
            <GroupRow
              icon="bike"
              label="Rider application"
              trailing={
                <StatusPill
                  icon={rider.status === 'pending' ? 'clock' : 'x'}
                  label={
                    rider.status === 'pending'
                      ? 'Pending review'
                      : rider.status === 'rejected'
                        ? 'Rejected'
                        : 'Suspended'
                  }
                  tone={rider.status === 'pending' ? 'active' : 'ended'}
                />
              }
            />
          </Group>
        ) : null}

        <Group title="Account">
          <GroupRow
            icon="user"
            label="Name"
            value={user?.fullName || 'Add'}
            onPress={startEditing}
          />
          <GroupRow icon="phone" label="Phone" value={user?.phone} />
        </Group>

        {places.data && places.data.length > 0 ? (
          <Group title="Saved places">
            {places.data.map((place) => (
              <GroupRow
                key={place.id}
                icon={
                  place.label.toLowerCase() === 'home'
                    ? 'home'
                    : place.label.toLowerCase() === 'work'
                      ? 'briefcase'
                      : 'pin'
                }
                label={place.label}
                value={place.landmark ?? place.addressText}
                onPress={() => {
                  setError(null)
                  setPlaceLabel(place.label)
                  setManaging(managing?.id === place.id ? null : place)
                }}
              />
            ))}
          </Group>
        ) : null}

        {managing ? (
          <Stack space={8}>
            <TextField
              value={placeLabel}
              onChangeText={setPlaceLabel}
              placeholder="Label"
              maxLength={40}
              returnKeyType="done"
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                label="Remove"
                variant="quiet"
                tone="danger"
                flex
                disabled={removePlace.isPending}
                onPress={() => removePlace.mutate(managing)}
              />
              <Button
                label="Save"
                flex
                disabled={
                  renamePlace.isPending ||
                  placeLabel.trim().length === 0 ||
                  placeLabel.trim() === managing.label
                }
                onPress={() => renamePlace.mutate(managing)}
              />
            </View>
          </Stack>
        ) : null}

        <Group title="Help">
          <GroupRow icon="file" label="Privacy" onPress={() => router.push('/privacy')} />
          <GroupRow icon="phone" label="Support" onPress={() => router.push('/support')} />
        </Group>

        <Stack space={8}>
          <Button
            label="Log out"
            variant="secondary"
            onPress={() => signOut.mutate()}
            disabled={signOut.isPending}
          />
          {confirmDelete ? (
            <View
              style={{
                gap: 12,
                padding: 16,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.danger,
              }}
            >
              <Text variant="body" style={{ fontWeight: '500' }}>
                Delete your account?
              </Text>
              <Text variant="caption" tone="muted">
                This removes your account and can't be undone.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  label="Keep account"
                  variant="quiet"
                  flex
                  onPress={() => setConfirmDelete(false)}
                />
                <Button
                  label="Delete"
                  tone="danger"
                  flex
                  onPress={() => remove.mutate()}
                  disabled={remove.isPending}
                />
              </View>
            </View>
          ) : (
            <Button
              label="Delete account"
              variant="quiet"
              tone="danger"
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </Stack>

        {error ? (
          <Text variant="caption" tone="danger" align="center">
            {error}
          </Text>
        ) : null}
      </Stack>
    </Screen>
  )
}
