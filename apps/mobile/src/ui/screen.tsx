import { router } from 'expo-router'
import type { ReactNode } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from './icon'
import { useShellInset } from './shell-inset'
import { Text } from './text'
import { colors, controlHeight, space } from './theme'

export function Screen({
  title,
  back,
  action,
  footer,
  children,
  scroll = true,
  modal = false,
  refresh,
  tab = false,
  header = true,
}: {
  title?: string
  back?: boolean
  action?: ReactNode
  footer?: ReactNode
  children: ReactNode
  scroll?: boolean
  // iOS presents modals as a card that already starts below the status bar, so the
  // top safe-area inset would be applied twice. Android modals are full screen.
  modal?: boolean
  // Adds pull-to-refresh to the scrolling body.
  refresh?: { refreshing: boolean; onRefresh: () => void }
  // Screens inside the tab bar: the bar already covers the bottom inset, so no extra space.
  tab?: boolean
  // Hide the top bar (back, title, action) for screens that bring their own header.
  header?: boolean
}) {
  const insets = useSafeAreaInsets()
  const shellInset = useShellInset()
  const topInset = shellInset ? 0 : modal && Platform.OS === 'ios' ? space[8] : insets.top
  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      refreshControl={
        refresh ? (
          <RefreshControl
            refreshing={refresh.refreshing}
            onRefresh={refresh.onRefresh}
            tintColor={colors.primary}
          />
        ) : undefined
      }
      contentContainerStyle={{
        paddingHorizontal: space[24],
        // The footer brings its own spacing, so the scroll area adds none above it.
        paddingBottom: tab || footer ? 0 : space[24],
        paddingTop: header ? 0 : space[16],
        flexGrow: 1,
      }}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, paddingHorizontal: space[24] }}>{children}</View>
  )

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper, paddingTop: topInset }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {header ? (
        <View
          style={{
            height: controlHeight,
            marginHorizontal: space[24],
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          {back ? (
            <View style={{ width: controlHeight, height: controlHeight }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/(send)'))}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="arrowLeft" />
              </Pressable>
            </View>
          ) : null}
          {/* Without a back button the title sits at the left edge; with one, it is centered. */}
          <Text
            variant="title"
            align={back ? 'center' : 'left'}
            style={{ flex: 1, fontSize: 24, lineHeight: 28, fontWeight: '700' }}
            numberOfLines={1}
          >
            {title ?? ''}
          </Text>
          <View
            style={{
              width: controlHeight,
              height: controlHeight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {action}
          </View>
        </View>
      ) : null}
      {body}
      {footer ? (
        <View
          style={{
            paddingHorizontal: space[24],
            paddingTop: space[16],
            // On tab screens the tab bar already covers the inset.
            paddingBottom: tab ? space[16] : Math.max(insets.bottom, space[16]),
          }}
        >
          {footer}
        </View>
      ) : tab ? null : (
        <View style={{ height: insets.bottom }} />
      )}
    </KeyboardAvoidingView>
  )
}
