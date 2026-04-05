import { useMemo } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { Roles, useAuthStore } from '../../stores/authStore'
import logo from '../../assets/zorvyn-logo.svg'
import { RoleSwitcher } from './RoleSwitcher'

const navLinkBase =
  'inline-flex items-center border-b-2 border-transparent px-2.5 py-2 text-xs font-medium tracking-[0.01em] text-slate-300/90 transition-colors duration-200 hover:text-white sm:px-3 sm:text-sm'

export function Topbar() {
  const role = useAuthStore((s) => s.user?.role)

  const navItems = useMemo(() => {
    const items = [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/transactions', label: 'Transactions' },
      { to: '/budgets', label: 'Budgets' },
    ]

    if (role === Roles.ADMIN || role === Roles.ANALYST) items.push({ to: '/analytics', label: 'Analytics' })
    if (role === Roles.ADMIN) items.push({ to: '/users', label: 'User Management' })

    return items
  }, [role])

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-gradient-to-r from-[#020817] via-[#031334] to-[#020817] shadow-[0_16px_40px_-28px_rgba(2,12,44,0.95)]">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 sm:px-4 lg:grid-cols-[280px_minmax(0,1fr)_auto] lg:gap-x-6 lg:px-8">
        <div className="flex min-w-0 items-center overflow-visible lg:min-h-[42px]">
          <Link to="/dashboard" className="inline-flex items-center" aria-label="Go to dashboard">
            <img
              src={logo}
              alt="Zorvyn fintech"
              className="h-6 w-auto shrink-0 object-contain sm:h-7 lg:h-8"
            />
          </Link>
        </div>

        <nav aria-label="Primary" className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:justify-self-center">
          <div className="overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none]">
            <div className="flex min-w-max items-center gap-1.5 lg:justify-center">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  className={({ isActive }) => `${navLinkBase} ${isActive ? 'border-cyan-400 text-white' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3 lg:justify-self-end">
          <RoleSwitcher />
        </div>
      </div>
    </header>
  )
}
