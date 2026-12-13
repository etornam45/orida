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
import {
  applyOnceThenRide,
  earnOnYourBike,
  onlyTheRightPerson,
  sendAcrossTown,
  watchItArrive,
  youSetThePrice,
} from '@/ui/onboarding-art'
import { Button, colors, space, Stack, Text } from '@/ui'

const slides = [
  {
    key: 'send',
    art: sendAcrossTown,
    title: 'Send a parcel across Kumasi',
    body: 'Hand a small package to a rider. It goes from a shop, a home, or wherever you pin on the map.',
  },
  {
    key: 'price',
    art: youSetThePrice,
    title: 'You set the price',
    body: 'Name what you will pay. Riders nearby can accept it, or offer a different fare.',
  },
  {
    key: 'watch',
    art: watchItArrive,
    title: 'Follow it to the door',
    body: 'Once a rider takes the job, watch the trip from pickup through to drop-off.',
  },
  {
    key: 'code',
    art: onlyTheRightPerson,
    title: 'Only the right person receives it',
    body: 'The receiver reads a six-digit code. The rider photographs the handoff before the trip ends.',
  },
  {
    key: 'earn',
    art: earnOnYourBike,
    title: 'Earn on your bike',
    body: 'Go online, take trips close to you, and collect the fare in cash.',
  },
  {
    key: 'apply',
    art: applyOnceThenRide,
    title: 'Apply once, then ride',
    body: 'Share your name, your bike, and a few documents. After a review, you can start delivering.',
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
          height: 48,
          paddingHorizontal: space[24],
          alignItems: 'flex-end',
          justifyContent: 'center',
        }}
      >
        {last ? null : (
          <Pressable accessibilityRole="button" onPress={finish} hitSlop={12}>
            <Text tone="muted">Skip</Text>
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
            <View style={{ flex: 1, marginBottom: space[16], alignItems: 'center' }}>
              <SvgXml
                xml={item.art}
                width={width - space[24] * 2}
                height={Math.max(pageHeight - 148, 0)}
              />
            </View>
            <Stack space={8}>
              <Text variant="title">{item.title}</Text>
              <Text tone="muted">{item.body}</Text>
            </Stack>
          </View>
        )}
      />
      <View
        style={{
          paddingHorizontal: space[24],
          paddingTop: space[24],
          paddingBottom: insets.bottom + space[16],
          gap: space[24],
        }}
      >
        <View style={{ flexDirection: 'row', gap: space[8] }}>
          {slides.map((slide, dot) => (
            <View
              key={slide.key}
              style={{
                width: dot === index ? 20 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: dot === index ? colors.primary : colors.hairline,
              }}
            />
          ))}
        </View>
        <Button label={last ? 'Get started' : 'Next'} onPress={next} />
      </View>
    </View>
  )
}
