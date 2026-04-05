import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'

import { apiCreateRoleSession } from '../api/auth'
import { apiAnalyticsInsights, apiBudgetPerformanceInsights, apiDashboardInsights } from '../api/insights'
import { Button } from '../components/Button'
import { RoleBadge } from '../components/RoleBadge'
import { Roles, useAuthStore } from '../stores/authStore'

const roleCards = [
  {
    role: Roles.ADMIN,
    title: 'Admin Console',
    subtitle: 'Full finance operations and user governance',
    accent: 'from-blue-600 to-cyan-500',
    cta: 'from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400',
    capabilities: [
      'Create, update, and delete transactions',
      'Create and manage monthly budgets',
      'Manage users, roles, and account status',
      'Access dashboard and advanced analytics',
    ],
  },
  {
    role: Roles.ANALYST,
    title: 'Analyst Access',
    subtitle: 'Read and analyze financial performance',
    accent: 'from-emerald-600 to-teal-500',
    cta: 'from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400',
    capabilities: [
      'View dashboard summary and trends',
      'Access analytics insights and category breakdowns',
      'Monitor budget utilization and overspend risk',
      'Review transactions with search and filters',
    ],
  },
  {
    role: Roles.VIEWER,
    title: 'Viewer Access',
    subtitle: 'Read-only visibility for business stakeholders',
    accent: 'from-slate-700 to-slate-500',
    cta: 'from-slate-700 to-slate-500 hover:from-slate-600 hover:to-slate-400',
    capabilities: [
      'View dashboard totals and recent activity',
      'View monthly budget utilization',
      'Browse transaction records',
      'No write permissions on finance data',
    ],
  },
]

const platformSignals = [
  {
    label: 'Security',
    value: 'Strict RBAC',
    detail: 'Every protected endpoint enforces role rules.',
  },
  {
    label: 'Validation',
    value: 'Input Guardrails',
    detail: 'Payloads and query params are validated before execution.',
  },
  {
    label: 'Performance',
    value: 'Warm Navigation',
    detail: 'Core insights and page chunks are prefetched after sign-in.',
  },
]

const assurancePoints = [
  'Role-based UI visibility for analytics and user administration',
  'Consistent session bootstrap for assignment and demo reviews',
  'Fast first navigation through proactive prefetching',
]

const toMonthStartParam = (value = new Date()) => {
  const year = value.getUTCFullYear()
  const month = String(value.getUTCMonth() + 1).padStart(2, '0')
  return `${year}-${month}-01`
}

const preloadPagesForRole = (role) => {
  const tasks = [import('./Dashboard'), import('./Transactions'), import('./Budgets')]
  if (role === Roles.ADMIN || role === Roles.ANALYST) {
    tasks.push(import('./Analytics'))
  }
  if (role === Roles.ADMIN) {
    tasks.push(import('./Users'))
  }
  return Promise.allSettled(tasks)
}

function AccessRoleCard({ item, onSelect, isPending, selectedRole }) {
  const isSelected = selectedRole === item.role

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border p-4 transition-all duration-300 sm:p-5 ${
        isSelected
          ? 'border-cyan-300/60 bg-slate-950 shadow-[0_0_0_1px_rgba(34,211,238,0.25),0_30px_60px_-28px_rgba(14,116,144,0.75)]'
          : 'border-slate-700/70 bg-slate-950/82 shadow-[0_24px_48px_-28px_rgba(15,23,42,0.95)] hover:-translate-y-1 hover:border-cyan-400/60 hover:shadow-[0_34px_70px_-28px_rgba(8,145,178,0.65)]'
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${item.accent}`} />

      <div className="mb-2 mt-2 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[1.05rem] font-semibold leading-tight text-white">{item.title}</h3>
        </div>
        <RoleBadge role={item.role} />
      </div>

      <p className="text-sm leading-relaxed text-slate-300">{item.subtitle}</p>

      <ul className="mt-4 space-y-2 text-sm text-slate-200/90">
        {item.capabilities.map((capability) => (
          <li key={capability} className="flex items-start gap-2">
            <span className="mt-[0.45rem] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300/90" />
            <span>{capability}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-5">
        <Button
          className={`w-full rounded-xl bg-gradient-to-r ${item.cta} text-white shadow-lg shadow-slate-950/50`}
          disabled={isPending}
          onClick={() => onSelect(item.role)}
        >
          {isPending && isSelected ? 'Preparing session...' : `Continue as ${item.role}`}
        </Button>
      </div>
    </article>
  )
}

export function AccessPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const setSession = useAuthStore((s) => s.setSession)

  const targetPath = typeof location.state?.from === 'string' ? location.state.from : '/dashboard'

  const mutation = useMutation({
    mutationFn: (role) => apiCreateRoleSession(role),
    onSuccess: (data) => {
      setSession({ accessToken: data.accessToken, user: data.user })
      queryClient.clear()

      const monthParam = toMonthStartParam(new Date())
      const prefetchTasks = [
        queryClient.prefetchQuery({
          queryKey: ['insights', 'dashboard'],
          queryFn: ({ signal }) => apiDashboardInsights({ granularity: 'month' }, { signal }),
          staleTime: 60_000,
        }),
        queryClient.prefetchQuery({
          queryKey: ['budgets', 'performance', monthParam],
          queryFn: ({ signal }) => apiBudgetPerformanceInsights({ month: monthParam }, { signal }),
          staleTime: 60_000,
        }),
      ]

      if (data.user.role === Roles.ADMIN || data.user.role === Roles.ANALYST) {
        prefetchTasks.push(
          queryClient.prefetchQuery({
            queryKey: ['insights', 'analytics', 'month'],
            queryFn: ({ signal }) => apiAnalyticsInsights({ granularity: 'month' }, { signal }),
            staleTime: 60_000,
          })
        )
      }

      void Promise.allSettled(prefetchTasks)
      void preloadPagesForRole(data.user.role)

      toast.success(`Access granted as ${data.user.role}`)
      navigate(targetPath, { replace: true })
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Unable to start session')
    },
  })

  if (accessToken && user) {
    return <Navigate to={targetPath} replace />
  }

  return (
    <div className="access-page-bg relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 access-page-grid opacity-45" />
      <div className="pointer-events-none absolute -left-24 top-[-140px] h-[360px] w-[360px] rounded-full bg-cyan-400/30 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-[-150px] h-[420px] w-[420px] rounded-full bg-blue-500/25 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1460px] items-center px-4 py-8 sm:px-6 lg:px-10">
        <section className="w-full rounded-[30px] border border-slate-700/75 bg-slate-950/70 p-5 shadow-[0_40px_110px_-50px_rgba(14,116,144,0.75)] backdrop-blur-xl sm:p-8 xl:p-10">
          <div className="grid gap-8 xl:grid-cols-[1.05fr_1.35fr] xl:gap-10">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-100">
                  Zorvyn Finance Platform
                </span>
                <span className="inline-flex items-center rounded-full border border-blue-300/25 bg-blue-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-100">
                  Secure Access Gateway
                </span>
              </div>

              <div>
                <h1 className="text-3xl font-semibold tracking-[-0.02em] text-white sm:text-4xl xl:text-[2.9rem]">
                  Role-Based Access Entry
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                  Login and signup pages are intentionally removed. Choose the role you want to evaluate and enter the
                  dashboard with strict backend enforcement.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {platformSignals.map((item) => (
                  <article key={item.label} className="rounded-2xl border border-slate-700/70 bg-slate-950/70 p-3.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{item.label}</div>
                    <div className="mt-1.5 text-sm font-semibold text-white">{item.value}</div>
                    <div className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.detail}</div>
                  </article>
                ))}
              </div>

              <article className="rounded-2xl border border-slate-700/70 bg-slate-950/70 p-4 sm:p-5">
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">What This Mode Guarantees</div>
                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-200">
                  {assurancePoints.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span className="mt-[0.45rem] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {roleCards.map((item) => (
                <AccessRoleCard
                  key={item.role}
                  item={item}
                  isPending={mutation.isPending}
                  selectedRole={mutation.variables}
                  onSelect={(role) => mutation.mutate(role)}
                />
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
