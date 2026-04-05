import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

export function RoleGuard({ allow, children }) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const role = useAuthStore((s) => s.user?.role)

  if (!accessToken || !role) return <Navigate to="/access" replace />
  if (!allow.includes(role)) return <Navigate to="/dashboard" replace />
  return children
}
