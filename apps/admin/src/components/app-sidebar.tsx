import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth'
import { ChevronsUpDownIcon, LogOutIcon, SquareUserIcon } from '@/components/icons'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { localPhone } from '@/lib/format'
import { NAV, navFor } from '@/nav'

export function AppSidebar() {
  const { session, signOut } = useAuth()
  const { pathname } = useLocation()
  const { isMobile, setOpenMobile } = useSidebar()
  const active = navFor(pathname)
  const who = session?.user.fullName ?? localPhone(session?.user.phone ?? '')

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-6 pb-4">
        <div className="flex h-8 items-center gap-2 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <img
            src="/favicon.png"
            alt=""
            className="size-8 shrink-0 rounded-md"
            width={32}
            height={32}
          />
          <span className="text-title group-data-[collapsible=icon]:hidden">
            Orida <span className="text-brand">Admin</span>
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="px-3">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={item === active} tooltip={item.label}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => {
                        if (isMobile) setOpenMobile(false)
                      }}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="px-3 pb-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={who}>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-card text-muted-foreground ring-1 ring-border">
                    <SquareUserIcon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-col text-left">
                    <span className="truncate text-body text-foreground">{who}</span>
                    <span className="truncate text-caption text-muted-foreground">Admin</span>
                  </span>
                  <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? 'top' : 'right'} align="end" className="w-56">
                <DropdownMenuLabel className="text-caption text-muted-foreground">
                  Signed in as {who}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => void signOut()}>
                  <LogOutIcon />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
