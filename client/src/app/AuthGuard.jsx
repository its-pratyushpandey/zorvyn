import { Navigate, useLocation } from 'react-router-dom'

import { Card } from '../components/Card'
import { useAuthStore } from '../stores/authStore'

export function AuthGuard({ children }) {
	const location = useLocation()
	const accessToken = useAuthStore((s) => s.accessToken)
	const user = useAuthStore((s) => s.user)

	if (accessToken && !user) {
		return (
			<div className="mx-auto max-w-md pt-10">
				<Card title="Signing you in…" subtitle="Validating session">
					<div className="text-sm text-slate-700 dark:text-slate-300">Please wait.</div>
				</Card>
			</div>
		)
	}

	if (!accessToken || !user) {
		return <Navigate to="/access" replace state={{ from: `${location.pathname}${location.search}` }} />
	}

	return children
}

