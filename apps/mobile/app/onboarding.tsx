import { router } from 'expo-router'
import { useRef, useState } from 'react'
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native'
import { SvgXml } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSession } from '@/lib/session'
import { parcel, resume, scooter, tracking, verified, wallet } from '@/ui/illustrations'
import { borderWidth, Button, colors, space, Stack, Text } from '@/ui'

const slides = [
  {
    key: 'send',
    art: parcel,
    eyebrow: 'SEND',
    title: 'Send a parcel across Kumasi',
    body: 'Set pickup and drop-off, and a rider nearby comes for it.',
  },
  {
    key: 'price',
    art: wallet,
    eyebrow: 'PRICE',
    title: 'You set the price',
    body: 'Put in what you want to pay. Riders take it or suggest another.',
  },
  {
    key: 'watch',
    art: tracking,
    eyebrow: 'TRACK',
    title: 'Watch it on the way',
    body: 'Follow the rider on the map until it gets there.',
  },
  {
    key: 'code',
    art: verified,
    eyebrow: 'HANDOFF',
    title: 'Only the receiver gets it',
    body: 'The rider asks for the receiver’s code before ending the trip.',
  },
  {
    key: 'earn',
    art: scooter,
    eyebrow: 'RIDERS',
    title: 'Earn on your bike',
    body: 'Go online, pick jobs near you, and collect cash.',
  },
  {
    key: 'apply',
    art: resume,
    eyebrow: 'JOIN',
    title: 'Apply once, then ride',
    body: 'Add your Ghana card and bike details. Once approved, you can ride.',
  },
] as const

export default function Onboarding() {
  const session = useSession((state) => state.session)
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const list = useRef<FlatList<(typeof slides)[number]>>(null)
  const [index, setIndex] = useState(0)
  const [pageHeight, setPageHeight] = useState(0)
  const last = index === slides.length - 1

  function finish() {
    router.replace(session ? '/' : '/(auth)/phone')
  }

  function next() {
    if (last) {
      finish()
      return
    }
    const nextIndex = index + 1
    list.current?.scrollToIndex({ index: nextIndex, animated: true })
    setIndex(nextIndex)
  }

  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width)
    if (nextIndex >= 0 && nextIndex < slides.length) setIndex(nextIndex)
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top }}>
      <View
        style={{
          height: 56,
          paddingHorizontal: space[24],
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text variant="caption" tone="muted" style={{ fontWeight: '500' }}>
          {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </Text>
        <View
          style={{
            position: 'absolute',
            left: space[24],
            right: space[24],
            bottom: 0,
            height: borderWidth * 2,
            borderRadius: borderWidth * 2 / 2,
            backgroundColor: colors.hairline,
          }}
        >
          <View
            style={{
              width: `${((index + 1) / slides.length) * 100}%`,
              height: borderWidth * 2,
              borderRadius: borderWidth * 2 / 2,
              backgroundColor: colors.primary,
            }}
          />
        </View>
        {last ? (
          <View />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
            onPress={finish}
            hitSlop={12}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Text tone="muted" style={{ fontWeight: '500' }}>Skip</Text>
          </Pressable>
        )}
      </View>
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={slides}
        keyExtractor={(slide) => slide.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onScrollEnd}
        onLayout={(event) => setPageHeight(event.nativeEvent.layout.height)}
        getItemLayout={(_, itemIndex) => ({
          length: width,
          offset: width * itemIndex,
          index: itemIndex,
        })}
        renderItem={({ item }) => (
          <View style={{ width, height: pageHeight, paddingHorizontal: space[24] }}>
            <View
              style={{
                flex: 1,
                marginTop: space[16],
                marginBottom: space[24],
                padding: space[16],
                borderRadius: space[8],
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              <SvgXml
                xml={item.art}
                width={width - space[24] * 4}
                height={Math.max(pageHeight - 188, 0)}
                preserveAspectRatio="xMidYMid meet"
              />
            </View>
            <Stack space={8}>
              <Text
                variant="caption"
                tone="primary"
                style={{ fontWeight: '700', letterSpacing: 1.2 }}
              >
                {item.eyebrow}
              </Text>
              <Text variant="title" style={{ maxWidth: 330, fontWeight: '700' }}>
                {item.title}
              </Text>
              <Text tone="muted" style={{ maxWidth: 330 }}>
                {item.body}
              </Text>
            </Stack>
          </View>
        )}
      />
      <View
        style={{
          paddingHorizontal: space[24],
          paddingTop: space[16],
          paddingBottom: insets.bottom + space[16],
        }}
      >
        <Button label={last ? 'Start using Orida' : 'Continue'} onPress={next} />
      </View>
    </View>
  )
}
