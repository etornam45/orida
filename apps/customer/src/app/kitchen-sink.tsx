import React, { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ThemeProvider,
  useTheme,
  Text,
  Button,
  Field,
  PhoneField,
  PriceStepper,
  Banner,
  StatusPill,
  EmptyState,
  ConnectionBanner,
  CodeDisplay,
  OfferCard,
  RequestCard,
  WalletChip,
  RouteSummary,
  StatusTimeline,
  ChannelBadge,
} from '@orida/ui'

export default function KitchenSinkScreen() {
  const [dark, setDark] = useState(false)
  const [price, setPrice] = useState(2500)
  const [text, setText] = useState('')

  return (
    <ThemeProvider preference={dark ? 'dark' : 'light'}>
      <KitchenSinkContent
        isDark={dark}
        toggleDark={() => setDark((d) => !d)}
        price={price}
        setPrice={setPrice}
        text={text}
        setText={setText}
      />
    </ThemeProvider>
  )
}

function KitchenSinkContent({
  isDark,
  toggleDark,
  price,
  setPrice,
  text,
  setText,
}: {
  isDark: boolean
  toggleDark: () => void
  price: number
  setPrice: (v: number) => void
  text: string
  setText: (v: string) => void
}) {
  const { colors, space } = useTheme()

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={[styles.container, { padding: space[4], gap: space[4] }]}>
        <View style={styles.headerRow}>
          <Text variant="title">UI Kitchen Sink</Text>
          <Button
            title={isDark ? '☀️ Light' : '🌙 Dark'}
            variant="secondary"
            size="sm"
            onPress={toggleDark}
          />
        </View>

        {/* 1. All Five Cross-Cutting States */}
        <Text variant="heading">Cross-Cutting States</Text>
        <Banner tone="info" title="Loading state" message="Fetching quotes from dispatch..." />
        <Banner tone="warning" title="Offline / Reconnecting" message="ConnectionBanner shown when socket drops." />
        <Banner tone="danger" title="Error state" message="INSUFFICIENT_BALANCE: Top up wallet to accept." />
        <Banner tone="money" title="Money notice" message="Agreed GH₵25. Pay cash or MoMo on arrival." />
        <ConnectionBanner status="disconnected" />
        <EmptyState
          title="No requests nearby"
          description="Go online to see live errand broadcasts in Kumasi."
          actionLabel="Go Online"
          onAction={() => alert('Online toggled')}
        />

        {/* 2. Actions & CTAs */}
        <Text variant="heading">Actions & 56pt CTA</Text>
        <Button title="Primary Brand CTA (56 pt)" variant="primary" size="lg" onPress={() => {}} />
        <Button title="Secondary Action" variant="secondary" size="md" onPress={() => {}} />
        <Button title="Kente Gold Action" variant="money" size="md" onPress={() => {}} />
        <Button title="Destructive Action" variant="danger" size="md" onPress={() => {}} />

        {/* 3. Inputs */}
        <Text variant="heading">Inputs</Text>
        <PhoneField label="Customer Phone (+233)" placeholder="024 123 4567" />
        <Field
          label="Landmark & Note"
          value={text}
          onChangeText={setText}
          placeholder="e.g. Near Kejetia Pharmacy"
        />

        {/* 4. Money & Pricing Centerpiece */}
        <Text variant="heading">Gold PriceStepper</Text>
        <PriceStepper
          valuePesewas={price}
          minPesewas={1500}
          maxPesewas={4500}
          onChange={setPrice}
        />

        {/* 5. Domain Components */}
        <Text variant="heading">Domain Components</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <WalletChip balancePesewas={1200} />
          <WalletChip balancePesewas={-300} />
          <ChannelBadge channel="admin" />
        </View>

        <StatusTimeline currentStatus="in_transit" />
        <CodeDisplay code="4829" />

        <RouteSummary
          pickupText="Kejetia Market, Adum"
          pickupLandmark="Blue gate near pharmacy"
          dropoffText="KNUST Main Gate"
          dropoffLandmark="Opposite Barclays bank"
          distanceKm={6.2}
        />

        <OfferCard
          offer={{
            id: '1',
            riderName: 'Yaw Mensah',
            rating: 4.8,
            tripsCount: 120,
            pricePesewas: 2800,
            etaMinutes: 6,
            remainingSeconds: 62,
          }}
          onAccept={() => alert('Accepted')}
          onCounter={() => alert('Counter opened')}
        />

        <RequestCard
          request={{
            id: 'req-1',
            pickupText: 'Kejetia Market',
            dropoffText: 'KNUST Commercial Area',
            pricePesewas: 2500,
            feePesewas: 200,
            distanceKm: 0.8,
          }}
          onMakeOffer={() => alert('Making offer')}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, paddingBottom: 40 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
})
