import { Roles } from '../stores/authStore'

const styles = {
	[Roles.ADMIN]: 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:bg-blue-600/15 dark:text-blue-200',
	[Roles.ANALYST]: 'border-green-600/30 bg-green-600/10 text-green-700 dark:bg-green-600/15 dark:text-green-200',
	[Roles.VIEWER]: 'border-slate-400/60 bg-slate-400/10 text-slate-700 dark:border-slate-600/40 dark:bg-slate-600/15 dark:text-slate-200',
}

export function RoleBadge({ role, className = '' }) {
	const value = role || Roles.VIEWER
	const cls = styles[value] || styles[Roles.VIEWER]

	return (
		<span
			className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${cls} ${className}`}
		>
			{value}
		</span>
	)
}

