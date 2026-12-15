import ArrowLeft from '@keyline-icons/react-native/sharp/duotone/icons/arrow-left'
import Bike from '@keyline-icons/react-native/sharp/duotone/icons/bike'
import BracketArrowUp from '@keyline-icons/react-native/sharp/duotone/icons/bracket-arrow-up'
import Briefcase from '@keyline-icons/react-native/sharp/duotone/icons/briefcase'
import Camera from '@keyline-icons/react-native/sharp/duotone/icons/camera'
import Check from '@keyline-icons/react-native/sharp/duotone/icons/check'
import Clock from '@keyline-icons/react-native/sharp/duotone/icons/clock'
import DeleteIcon from '@keyline-icons/react-native/sharp/duotone/icons/delete'
import FileText from '@keyline-icons/react-native/sharp/duotone/icons/file-text'
import Home from '@keyline-icons/react-native/sharp/duotone/icons/home'
import IdCard from '@keyline-icons/react-native/sharp/duotone/icons/id-card'
import ImageIcon from '@keyline-icons/react-native/sharp/duotone/icons/image'
import List from '@keyline-icons/react-native/sharp/duotone/icons/list'
import LogOut from '@keyline-icons/react-native/sharp/duotone/icons/log-out'
import MapPin from '@keyline-icons/react-native/sharp/duotone/icons/map-pin-2'
import Minus from '@keyline-icons/react-native/sharp/duotone/icons/minus'
import Navigation from '@keyline-icons/react-native/sharp/duotone/icons/navigation'
import NavigationLine from '@keyline-icons/react-native/sharp/duotone/icons/navigation-line'
import PackageIcon from '@keyline-icons/react-native/sharp/duotone/icons/package'
import PackageOpen from '@keyline-icons/react-native/sharp/duotone/icons/package-open'
import Phone from '@keyline-icons/react-native/sharp/duotone/icons/phone'
import Plus from '@keyline-icons/react-native/sharp/duotone/icons/plus'
import Receipt from '@keyline-icons/react-native/sharp/duotone/icons/receipt'
import Route from '@keyline-icons/react-native/sharp/duotone/icons/route'
import Search from '@keyline-icons/react-native/sharp/duotone/icons/search'
import SquareUser from '@keyline-icons/react-native/sharp/duotone/icons/square-user'
import Star from '@keyline-icons/react-native/sharp/duotone/icons/star'
import TriangleAlert from '@keyline-icons/react-native/sharp/duotone/icons/triangle-alert'
import User from '@keyline-icons/react-native/sharp/duotone/icons/user'
import Users from '@keyline-icons/react-native/sharp/duotone/icons/users'
import Wallet from '@keyline-icons/react-native/sharp/duotone/icons/wallet'
import X from '@keyline-icons/react-native/sharp/duotone/icons/x'
import NavigationFill from '@keyline-icons/react-native/sharp/fill/icons/navigation'
import StarFill from '@keyline-icons/react-native/sharp/fill/icons/star'
import type { ComponentProps, ComponentType } from 'react'
import { colors, emptyIconSize, iconSize } from './theme'

type GlyphProps = ComponentProps<typeof PackageIcon>

// Most icons are duotone; filled variants are for solid marks (rating star, send tab).
const icons = {
  arrowLeft: ArrowLeft,
  bike: Bike,
  briefcase: Briefcase,
  camera: Camera,
  check: Check,
  clock: Clock,
  delete: DeleteIcon,
  file: FileText,
  home: Home,
  idCard: IdCard,
  image: ImageIcon,
  list: List,
  logOut: LogOut,
  minus: Minus,
  pin: MapPin,
  navigation: Navigation,
  navigationFilled: NavigationFill,
  navigationLine: NavigationLine,
  package: PackageIcon,
  packageOpen: PackageOpen,
  phone: Phone,
  plus: Plus,
  receipt: Receipt,
  route: Route,
  search: Search,
  share: BracketArrowUp,
  squareUser: SquareUser,
  star: Star,
  starFilled: StarFill,
  triangleAlert: TriangleAlert,
  user: User,
  users: Users,
  wallet: Wallet,
  x: X,
} satisfies Record<string, ComponentType<GlyphProps>>

export type IconName = keyof typeof icons
export type DuotoneName = IconName

export function Icon({
  name,
  color = colors.inactive,
  size = iconSize,
}: {
  name: IconName
  color?: string
  size?: number
}) {
  const Glyph = icons[name]
  return <Glyph color={color} size={size} />
}

// Larger variant used by empty states and hero marks.
export function IconDuotone({
  name,
  color = colors.inactive,
  size = emptyIconSize,
}: {
  name: IconName
  color?: string
  size?: number
}) {
  return <Icon name={name} color={color} size={size} />
}
