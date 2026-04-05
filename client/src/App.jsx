import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AppShell } from './components/layout/AppShell'
import { AuthGuard } from './app/AuthGuard'
import { RoleGuard } from './app/RoleGuard'
import { Roles } from './stores/authStore'
const DashboardPage = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.DashboardPage })))
const TransactionsPage = lazy(() =>
  import('./pages/Transactions').then((m) => ({ default: m.TransactionsPage }))
)
const AnalyticsPage = lazy(() => import('./pages/Analytics').then((m) => ({ default: m.AnalyticsPage })))
const UsersPage = lazy(() => import('./pages/Users').then((m) => ({ default: m.UsersPage })))
const BudgetsPage = lazy(() => import('./pages/Budgets').then((m) => ({ default: m.BudgetsPage })))
const AccessPage = lazy(() => import('./pages/Access').then((m) => ({ default: m.AccessPage })))
const NotFoundPage = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFoundPage })))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="app-shell-bg relative min-h-screen overflow-hidden">
            <div className="pointer-events-none absolute inset-0 app-shell-grid opacity-40" />

            <div className="relative px-4 py-10">
              <div className="text-sm text-slate-600 dark:text-slate-400">Loading…</div>
            </div>
          </div>
        }
      >
        <Routes>
          <Route path="/access" element={<AccessPage />} />
          <Route path="/login" element={<Navigate to="/access" replace />} />
          <Route path="/signup" element={<Navigate to="/access" replace />} />

          <Route
            element={
              <AuthGuard>
                <AppShell />
              </AuthGuard>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/budgets" element={<BudgetsPage />} />
            <Route
              path="/analytics"
              element={
                <RoleGuard allow={[Roles.ADMIN, Roles.ANALYST]}>
                  <AnalyticsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/users"
              element={
                <RoleGuard allow={[Roles.ADMIN]}>
                  <UsersPage />
                </RoleGuard>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/access" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
