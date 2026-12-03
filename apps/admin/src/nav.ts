import {
  BikeIcon,
  ChartColumnStackedIcon,
  DatabaseCogIcon,
  type IconComponent,
  PackageIcon,
  ReceiptIcon,
  ScaleIcon,
  ServerIcon,
  UsersIcon,
} from '@/components/icons'

export interface NavItem {
  to: string
  label: string
  description: string
  icon: IconComponent
}

export const NAV: NavItem[] = [
  {
    to: '/',
    label: 'Overview',
    description: 'Live operations and trends',
    icon: ChartColumnStackedIcon,
  },
  {
    to: '/users',
    label: 'Users',
    description: 'Customers, riders and admins',
    icon: UsersIcon,
  },
  {
    to: '/riders',
    label: 'Riders',
    description: 'Applications, approvals and suspensions',
    icon: BikeIcon,
  },
  {
    to: '/orders',
    label: 'Orders',
    description: 'Every delivery, and phone orders',
    icon: PackageIcon,
  },
  {
    to: '/disputes',
    label: 'Disputes',
    description: 'Problems raised on orders',
    icon: ScaleIcon,
  },
  { to: '/ledger', label: 'Ledger', description: 'Rider wallet movements', icon: ReceiptIcon },
  { to: '/jobs', label: 'Jobs', description: 'Background work and failures', icon: ServerIcon },
  {
    to: '/config',
    label: 'Config',
    description: 'Runtime settings',
    icon: DatabaseCogIcon,
  },
]

export function navFor(pathname: string): NavItem {
  return NAV.find((item) => item.to !== '/' && pathname.startsWith(item.to)) ?? NAV[0]!
}
