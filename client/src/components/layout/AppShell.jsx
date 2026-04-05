import { Outlet } from 'react-router-dom'

import { Topbar } from './Topbar'

export function AppShell() {
  return (
    <div className="app-shell-bg relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-0 app-shell-grid opacity-40" />

      <div className="relative flex min-h-dvh w-full flex-col">
        <Topbar />

        <main className="relative mx-auto flex-1 w-full max-w-[1600px] px-3 py-4 sm:px-4 sm:py-6 md:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
