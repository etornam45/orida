import { Outlet, useLocation } from 'react-router-dom'
import { AppSidebar } from '@/components/app-sidebar'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { navFor } from '@/nav'

export function Shell() {
  const { pathname } = useLocation()
  const page = navFor(pathname)

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-background">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-8">
          <SidebarTrigger className="-ml-2 text-muted-foreground" />
          <Separator orientation="vertical" className="h-6 data-vertical:self-center" />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-title">{page.label}</h1>
          </div>
          <p className="ml-auto hidden truncate text-caption text-muted-foreground sm:block">
            {page.description}
          </p>
        </header>
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
