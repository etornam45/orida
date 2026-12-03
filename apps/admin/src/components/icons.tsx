import * as K from '@keyline-icons/react/sharp/duotone'
import type { ComponentType } from 'react'

export type IconProps = K.IconProps
export type IconComponent = ComponentType<IconProps>

// Every icon in the admin is Keyline sharp duotone, drawn at stroke weight 1.
function weight1(Glyph: IconComponent): IconComponent {
  function Weighted(props: IconProps) {
    return <Glyph strokeWidth={1} {...props} />
  }
  Weighted.displayName = Glyph.displayName ?? Glyph.name
  return Weighted
}

// Used by components/ui
export const CheckIcon = weight1(K.CheckIcon)
export const ChevronDownIcon = weight1(K.ChevronDownIcon)
export const ChevronRightIcon = weight1(K.ChevronRightIcon)
export const ChevronUpIcon = weight1(K.ChevronUpIcon)
export const CircleCheckIcon = weight1(K.CircleCheckIcon)
export const InfoIcon = weight1(K.InfoIcon)
export const LoaderCircleIcon = weight1(K.LoaderCircleIcon)
export const OctagonXIcon = weight1(K.OctagonXIcon)
export const PanelLeftIcon = weight1(K.PanelLeftIcon)
export const TriangleAlertIcon = weight1(K.TriangleAlertIcon)
export const XIcon = weight1(K.XIcon)

// Used by the app
export const BanknoteIcon = weight1(K.BanknoteIcon)
export const BikeIcon = weight1(K.BikeIcon)
export const BracesIcon = weight1(K.BracesIcon)
export const ChartColumnIcon = weight1(K.ChartColumnIcon)
export const ChartColumnStackedIcon = weight1(K.ChartColumnStackedIcon)
export const ChevronsUpDownIcon = weight1(K.ChevronsUpDownIcon)
export const ClockIcon = weight1(K.ClockIcon)
export const DatabaseCogIcon = weight1(K.DatabaseCogIcon)
export const DeleteIcon = weight1(K.DeleteIcon)
export const InboxIcon = weight1(K.InboxIcon)
export const LogOutIcon = weight1(K.LogOutIcon)
export const MapPinIcon = weight1(K.MapPinIcon)
export const PackageIcon = weight1(K.PackageIcon)
export const PhoneIcon = weight1(K.PhoneIcon)
export const PlusIcon = weight1(K.PlusIcon)
export const ReceiptIcon = weight1(K.ReceiptIcon)
export const RefreshCwIcon = weight1(K.RefreshCwIcon)
export const RotateCwIcon = weight1(K.RotateCwIcon)
export const RouteIcon = weight1(K.RouteIcon)
export const ScaleIcon = weight1(K.ScaleIcon)
export const SearchIcon = weight1(K.SearchIcon)
export const ServerIcon = weight1(K.ServerIcon)
export const TrendingUpIcon = weight1(K.TrendingUpIcon)
export const UserCheckIcon = weight1(K.UserCheckIcon)
export const SquareUserIcon = weight1(K.SquareUserIcon)
export const UsersIcon = weight1(K.UsersIcon)
export const WalletIcon = weight1(K.WalletIcon)
