import { formatGhs } from '@orida/shared'
import { View } from 'react-native'
import { Button } from './button'
import { Countdown } from './countdown'
import { Icon } from './icon'
import type { Coordinates } from './navigate-button'
import { PriceCounter } from './price-counter'
import { RouteStops } from './route-stops'
import { StatusPill } from './status-pill'
import { Text } from './text'
import { colors, radius } from './theme'

export interface OfferDraft {
  price: number
  min: number
  max: number
}

/**
 * A delivery request for riders: how far the pickup is and when it expires, the route,
 * the price, then Accept or make an offer (the price counter opens inline).
 */
export function RequestCard({
  from,
  to,
  fromPoint,
  toPoint,
  pickupAway,
  expiresAt,
  price,
  caption,
  sent,
  counter,
  draft,
  accepting,
  sending,
  onAccept,
  onAcceptCounter,
  onDeclineCounter,
  onWithdraw,
  onStartOffer,
  onCancelOffer,
  onPrice,
  onSendOffer,
}: {
  from: string
  to: string
  fromPoint?: Coordinates
  toPoint?: Coordinates
  pickupAway: string
  expiresAt: string
  price: number
  caption: string
  // The rider already has an offer waiting on this request.
  sent: boolean
  // The customer's counter to the rider's offer, waiting for an answer.
  counter: { price: number } | null
  // Set while the offer panel is open on this card.
  draft: OfferDraft | null
  accepting: boolean
  sending: boolean
  onAccept: () => void
  onAcceptCounter: () => void
  onDeclineCounter: () => void
  onWithdraw: () => void
  onStartOffer: () => void
  onCancelOffer: () => void
  onPrice: (price: number) => void
  onSendOffer: () => void
}) {
  return (
    <View style={{ gap: 12, padding: 12, borderRadius: radius, backgroundColor: colors.white }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="pin" size={16} color={colors.primary} />
          <Text variant="caption" style={{ fontWeight: '500' }}>
            {`${pickupAway} to pickup`}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="clock" size={16} />
          <Countdown until={expiresAt} variant="caption" tone="muted" />
        </View>
      </View>

      <RouteStops from={from} to={to} fromPoint={fromPoint} toPoint={toPoint} />
      <View style={{ height: 1, marginHorizontal: -12, backgroundColor: colors.hairline }} />

      <View
        style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}
      >
        <Text variant="title" style={{ fontWeight: '500' }}>
          {formatGhs(price)}
        </Text>
        <Text variant="caption" tone="muted">
          {caption}
        </Text>
      </View>

      {counter ? (
        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              borderRadius: 8,
              backgroundColor: colors.primarySoft,
            }}
          >
            <View>
              <Text variant="caption" tone="muted">
                Customer countered
              </Text>
              <Text variant="title" tone="primary" style={{ fontWeight: '500' }}>
                {formatGhs(counter.price)}
              </Text>
            </View>
            <Icon name="clock" size={20} color={colors.primary} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              label="Decline"
              variant="quiet"
              flex
              disabled={accepting}
              onPress={onDeclineCounter}
            />
            <Button
              label={`Accept ${formatGhs(counter.price)}`}
              flex
              disabled={accepting}
              onPress={onAcceptCounter}
            />
          </View>
        </View>
      ) : sent ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <StatusPill icon="clock" label="Offer sent" tone="active" />
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            Waiting for the customer
          </Text>
          <Button
            label="Withdraw"
            variant="quiet"
            tone="danger"
            small
            disabled={accepting}
            onPress={onWithdraw}
          />
        </View>
      ) : draft ? (
        <View style={{ gap: 16 }}>
          <PriceCounter
            value={draft.price}
            min={draft.min}
            max={draft.max}
            suggested={price}
            resetLabel="Back to asking price"
            onChange={onPrice}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Cancel" variant="quiet" flex onPress={onCancelOffer} />
            <Button label="Send offer" flex disabled={sending} onPress={onSendOffer} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Offer" variant="secondary" flex onPress={onStartOffer} />
          <Button label="Accept" flex disabled={accepting} onPress={onAccept} />
        </View>
      )}
    </View>
  )
}
