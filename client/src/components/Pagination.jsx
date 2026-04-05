import { Button } from './Button'

export function Pagination({ page, pages, onPageChange }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-xs text-slate-600 dark:text-slate-400">
        Page <span className="text-slate-900 dark:text-slate-200">{page}</span> / {pages}
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <Button className="flex-1 sm:flex-none" variant="ghost" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Prev
        </Button>
        <Button className="flex-1 sm:flex-none" variant="ghost" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  )
}
