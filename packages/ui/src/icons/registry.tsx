import React from 'react'

// Linear icons (Inactive)
import { Home2Icon as HomeLinear } from '@solar-icons/react-native/linear/home-2'
import { BillListIcon as BillLinear } from '@solar-icons/react-native/linear/bill-list'
import { UserRoundedIcon as UserLinear } from '@solar-icons/react-native/linear/user-rounded'
import { Wallet2Icon as WalletLinear } from '@solar-icons/react-native/linear/wallet-2'
import { MapPointIcon as MapLinear } from '@solar-icons/react-native/linear/map-point'
import { BellIcon as BellLinear } from '@solar-icons/react-native/linear/bell'
import { BoxIcon as BoxLinear } from '@solar-icons/react-native/linear/box'
import { PhoneCallingIcon as PhoneLinear } from '@solar-icons/react-native/linear/phone-calling'
import { StarIcon as StarLinear } from '@solar-icons/react-native/linear/star'
import { ClockCircleIcon as ClockLinear } from '@solar-icons/react-native/linear/clock-circle'
import { RoutingIcon as RoutingLinear } from '@solar-icons/react-native/linear/routing'
import { CardReceiveIcon as CardLinear } from '@solar-icons/react-native/linear/card-receive'
import { ArrowLeftIcon as ArrowLeftLinear } from '@solar-icons/react-native/linear/arrow-left'
import { CloseCircleIcon as CloseLinear } from '@solar-icons/react-native/linear/close-circle'

// Bold icons (Active / Filled)
import { Home2Icon as HomeBold } from '@solar-icons/react-native/bold/home-2'
import { BillListIcon as BillBold } from '@solar-icons/react-native/bold/bill-list'
import { UserRoundedIcon as UserBold } from '@solar-icons/react-native/bold/user-rounded'
import { Wallet2Icon as WalletBold } from '@solar-icons/react-native/bold/wallet-2'
import { MapPointIcon as MapBold } from '@solar-icons/react-native/bold/map-point'
import { BellIcon as BellBold } from '@solar-icons/react-native/bold/bell'
import { BoxIcon as BoxBold } from '@solar-icons/react-native/bold/box'
import { PhoneCallingIcon as PhoneBold } from '@solar-icons/react-native/bold/phone-calling'
import { StarIcon as StarBold } from '@solar-icons/react-native/bold/star'
import { ClockCircleIcon as ClockBold } from '@solar-icons/react-native/bold/clock-circle'
import { RoutingIcon as RoutingBold } from '@solar-icons/react-native/bold/routing'
import { CardReceiveIcon as CardBold } from '@solar-icons/react-native/bold/card-receive'
import { ArrowLeftIcon as ArrowLeftBold } from '@solar-icons/react-native/bold/arrow-left'
import { CloseCircleIcon as CloseBold } from '@solar-icons/react-native/bold/close-circle'

export type IconName =
  | 'home'
  | 'orders'
  | 'profile'
  | 'wallet'
  | 'map'
  | 'mapPin'
  | 'bell'
  | 'box'
  | 'phone'
  | 'star'
  | 'clock'
  | 'routing'
  | 'card'
  | 'arrowLeft'
  | 'close'

export interface IconProps {
  name: IconName
  size?: number
  color?: any
  active?: boolean
}

const REGISTRY: Record<
  IconName,
  {
    linear: React.ComponentType<any>
    bold: React.ComponentType<any>
  }
> = {
  home: { linear: HomeLinear, bold: HomeBold },
  orders: { linear: BillLinear, bold: BillBold },
  profile: { linear: UserLinear, bold: UserBold },
  wallet: { linear: WalletLinear, bold: WalletBold },
  map: { linear: MapLinear, bold: MapBold },
  mapPin: { linear: MapLinear, bold: MapBold },
  bell: { linear: BellLinear, bold: BellBold },
  box: { linear: BoxLinear, bold: BoxBold },
  phone: { linear: PhoneLinear, bold: PhoneBold },
  star: { linear: StarLinear, bold: StarBold },
  clock: { linear: ClockLinear, bold: ClockBold },
  routing: { linear: RoutingLinear, bold: RoutingBold },
  card: { linear: CardLinear, bold: CardBold },
  arrowLeft: { linear: ArrowLeftLinear, bold: ArrowLeftBold },
  close: { linear: CloseLinear, bold: CloseBold },
}

export function SolarIcon({ name, size = 24, color = '#0F172A', active = false }: IconProps) {
  const item = REGISTRY[name]
  if (!item) return null

  const IconComp = active ? item.bold : item.linear
  return <IconComp size={size} color={color} />
}
