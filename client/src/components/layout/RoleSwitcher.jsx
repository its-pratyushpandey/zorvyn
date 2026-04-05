import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'

import { apiCreateRoleSession } from '../../api/auth'
import { Roles, useAuthStore } from '../../stores/authStore'

const ROLE_STORAGE_KEY = 'zorvyn.preferredRole'
const roleOptions = Object.values(Roles)

const persistPreferredRole = (role) => {
  if (typeof window === 'undefined') return
  if (!Object.values(Roles).includes(role)) return
  window.localStorage.setItem(ROLE_STORAGE_KEY, role)
}

export function RoleSwitcher() {
  const queryClient = useQueryClient()
  const role = useAuthStore((s) => s.user?.role || Roles.VIEWER)
  const setSession = useAuthStore((s) => s.setSession)

  const mutation = useMutation({
    mutationFn: apiCreateRoleSession,
    onSuccess: (data) => {
      setSession({ accessToken: data.accessToken, user: data.user })
      persistPreferredRole(data.user.role)
      queryClient.clear()
      toast.success(`Switched to ${data.user.role}`)
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Unable to switch role')
    },
  })

  return (
    <label className="relative block">
      <span className="sr-only">Switch role</span>
      <select
        className="min-w-[96px] appearance-none rounded-xl border border-slate-700/80 bg-slate-900/60 py-2 pl-3 pr-8 text-xs font-medium text-slate-100 shadow-sm transition-colors focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 sm:min-w-[118px]"
        value={role}
        disabled={mutation.isPending}
        onChange={(e) => {
          const nextRole = e.target.value
          if (!nextRole || nextRole === role) return
          mutation.mutate(nextRole)
        }}
      >
        {roleOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-300">
        ▼
      </span>
    </label>
  )
}
