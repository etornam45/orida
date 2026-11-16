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
import { HamburgerMenuIcon as HamburgerLinear } from '@solar-icons/react-native/linear/hamburger-menu'
import { ShieldCheckIcon as ShieldCheckLinear } from '@solar-icons/react-native/linear/shield-check'
import { BookmarkIcon as BookmarkLinear } from '@solar-icons/react-native/linear/bookmark'
import { FlagIcon as FlagLinear } from '@solar-icons/react-native/linear/flag'
import { ChatRoundDotsIcon as ChatLinear } from '@solar-icons/react-native/linear/chat-round-dots'
import { TargetIcon as TargetLinear } from '@solar-icons/react-native/linear/target'
import { VerifiedCheckIcon as VerifiedLinear } from '@solar-icons/react-native/linear/verified-check'
import { MagnifierIcon as SearchLinear } from '@solar-icons/react-native/linear/magnifier'
import { PenIcon as EditLinear } from '@solar-icons/react-native/linear/pen'
import { PlaneIcon as PlaneLinear } from '@solar-icons/react-native/linear/plane'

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
import { HamburgerMenuIcon as HamburgerBold } from '@solar-icons/react-native/bold/hamburger-menu'
import { ShieldCheckIcon as ShieldCheckBold } from '@solar-icons/react-native/bold/shield-check'
import { BookmarkIcon as BookmarkBold } from '@solar-icons/react-native/bold/bookmark'
import { FlagIcon as FlagBold } from '@solar-icons/react-native/bold/flag'
import { ChatRoundDotsIcon as ChatBold } from '@solar-icons/react-native/bold/chat-round-dots'
import { TargetIcon as TargetBold } from '@solar-icons/react-native/bold/target'
import { VerifiedCheckIcon as VerifiedBold } from '@solar-icons/react-native/bold/verified-check'
import { MagnifierIcon as SearchBold } from '@solar-icons/react-native/bold/magnifier'
import { PenIcon as EditBold } from '@solar-icons/react-native/bold/pen'
import { PlaneIcon as PlaneBold } from '@solar-icons/react-native/bold/plane'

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
  | 'menu'
  | 'shield'
  | 'bookmark'
  | 'flag'
  | 'chat'
  | 'target'
  | 'verified'
  | 'search'
  | 'edit'
  | 'plane'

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
  menu: { linear: HamburgerLinear, bold: HamburgerBold },
  shield: { linear: ShieldCheckLinear, bold: ShieldCheckBold },
  bookmark: { linear: BookmarkLinear, bold: BookmarkBold },
  flag: { linear: FlagLinear, bold: FlagBold },
  chat: { linear: ChatLinear, bold: ChatBold },
  target: { linear: TargetLinear, bold: TargetBold },
  verified: { linear: VerifiedLinear, bold: VerifiedBold },
  search: { linear: SearchLinear, bold: SearchBold },
  edit: { linear: EditLinear, bold: EditBold },
  plane: { linear: PlaneLinear, bold: PlaneBold },
}

export function SolarIcon({ name, size = 24, color = '#0F172A', active = false }: IconProps) {
  const item = REGISTRY[name]
  if (!item) return null

  const IconComp = active ? item.bold : item.linear
  return <IconComp size={size} color={color} />
}
