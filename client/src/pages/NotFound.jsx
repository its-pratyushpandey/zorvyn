import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">Not found</div>
      <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">That page does not exist.</div>
      <Link className="mt-4 inline-block text-sm text-blue-700 hover:text-blue-600 dark:text-blue-300 dark:hover:text-blue-200" to="/dashboard">
        Go to dashboard
      </Link>
    </div>
  )
}
