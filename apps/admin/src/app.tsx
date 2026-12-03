import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import { ConfigPage } from './pages/config'
import { DisputesPage } from './pages/disputes'
import { JobsPage } from './pages/jobs'
import { LedgerPage } from './pages/ledger'
import { LoginPage } from './pages/login'
import { OrdersPage } from './pages/orders'
import { OverviewPage } from './pages/overview'
import { RidersPage } from './pages/riders'
import { UsersPage } from './pages/users'
import { Shell } from './shell'

export function App() {
  const { session } = useAuth()
  if (!session) return <LoginPage />

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<OverviewPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="riders" element={<RidersPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="disputes" element={<DisputesPage />} />
        <Route path="ledger" element={<LedgerPage />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route path="config" element={<ConfigPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
