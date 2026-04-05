export function Card({ title, subtitle, children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white/95 min-w-0 p-4 shadow-sm backdrop-blur sm:p-5 dark:border-slate-800/80 dark:bg-slate-950/55 dark:shadow-[0_14px_36px_-24px_rgba(8,47,73,0.9)] ${className}`}
    >
      {title ? (
        <div className="mb-3 sm:mb-4">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</div>
          {subtitle ? <div className="text-xs text-slate-600 dark:text-slate-400">{subtitle}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}
