export function Input({ label, className = '', error, ...props }) {
  return (
    <label className={`block ${className}`}>
      {label ? <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">{label}</div> : null}
      <input
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-700"
        {...props}
      />
      {error ? <div className="mt-1 text-xs text-red-600 dark:text-red-300">{error}</div> : null}
    </label>
  )
}
