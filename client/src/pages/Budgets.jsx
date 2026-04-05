import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'

import { apiCreateBudget, apiDeleteBudget, apiUpdateBudget } from '../api/budgets'
import { apiBudgetPerformanceInsights } from '../api/insights'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { Skeleton } from '../components/Skeleton'
import { Roles, useAuthStore } from '../stores/authStore'
import { formatCurrency } from '../utils/format'

const toMonthInput = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value)
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${date.getUTCFullYear()}-${month}`
}

const monthToDateParam = (monthInput) => (monthInput ? `${monthInput}-01` : undefined)

const formatMonth = (value) =>
  new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
  }).format(new Date(value))

const getStatusBadgeClass = (status) => {
  if (status === 'overspent') {
    return 'border-red-600/30 bg-red-600/10 text-red-700 dark:bg-red-600/15 dark:text-red-200'
  }
  if (status === 'at-risk') {
    return 'border-amber-600/30 bg-amber-600/10 text-amber-700 dark:bg-amber-600/15 dark:text-amber-200'
  }
  return 'border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:bg-emerald-600/15 dark:text-emerald-200'
}

const clampUtilization = (value) => {
  const n = Number(value || 0)
  if (n < 0) return 0
  if (n > 100) return 100
  return n
}

export function BudgetsPage() {
  const queryClient = useQueryClient()
  const role = useAuthStore((s) => s.user?.role)
  const canWrite = role === Roles.ADMIN

  const [selectedMonth, setSelectedMonth] = useState(() => toMonthInput())
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState(null)
  const [deleteBudgetId, setDeleteBudgetId] = useState(null)

  const [newBudget, setNewBudget] = useState({
    category: '',
    month: toMonthInput(),
    limitAmount: '',
    notes: '',
  })

  const [editBudget, setEditBudget] = useState({
    category: '',
    month: toMonthInput(),
    limitAmount: '',
    notes: '',
  })

  const monthParam = useMemo(() => monthToDateParam(selectedMonth), [selectedMonth])

  const performanceQuery = useQuery({
    queryKey: ['budgets', 'performance', monthParam],
    queryFn: ({ signal }) => apiBudgetPerformanceInsights({ month: monthParam }, { signal }),
    staleTime: 60_000,
    placeholderData: (previousData) => previousData,
  })

  const createMutation = useMutation({
    mutationFn: apiCreateBudget,
    onSuccess: () => {
      toast.success('Budget created')
      setCreateOpen(false)
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Create failed'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => apiUpdateBudget(id, payload),
    onSuccess: () => {
      toast.success('Budget updated')
      setEditOpen(false)
      setEditingBudget(null)
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: apiDeleteBudget,
    onSuccess: () => {
      toast.success('Budget deleted')
      setDeleteBudgetId(null)
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  })

  const isLoading = performanceQuery.isLoading
  const isError = performanceQuery.isError
  const performance = performanceQuery.data
  const items = performance?.items || []
  const totals = performance?.totals || {
    totalBudgeted: 0,
    totalSpent: 0,
    totalRemaining: 0,
    utilizationPct: 0,
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">Budgets</div>
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Monthly planning with budget versus actual expense tracking
          </div>
        </div>

        <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <Input
            label="Month"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
          {canWrite ? <Button onClick={() => setCreateOpen(true)}>Create budget</Button> : null}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : isError ? (
        <Card title="Error" subtitle="Could not load budgets">
          <div className="text-sm text-slate-700 dark:text-slate-300">Try again in a moment.</div>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card title="Planned Budget" subtitle={formatMonth(monthParam)}>
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(totals.totalBudgeted)}
              </div>
            </Card>
            <Card title="Actual Spend" subtitle="Expense transactions against plan">
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(totals.totalSpent)}
              </div>
            </Card>
            <Card title="Remaining" subtitle="Budgeted - spent">
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(totals.totalRemaining)}
              </div>
            </Card>
            <Card title="Utilization" subtitle="Portfolio consumption">
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {totals.utilizationPct}%
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${totals.utilizationPct > 100 ? 'bg-red-500' : totals.utilizationPct >= 85 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${clampUtilization(totals.utilizationPct)}%` }}
                />
              </div>
            </Card>
          </div>

          {items.length === 0 ? (
            <Card title="Empty state" subtitle="No budgets configured for this month">
              <div className="text-sm text-slate-700 dark:text-slate-300">
                {canWrite
                  ? 'Create budget lines to track category utilization and overspend risk.'
                  : 'No budget has been configured yet for this month.'}
              </div>
            </Card>
          ) : (
            <Card title="Budget Lines" subtitle="Category-level utilization and risk status">
              <div className="space-y-2 md:hidden">
                {items.map((item) => (
                  <article
                    key={item._id}
                    className="rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.category}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{formatMonth(item.monthStart)}</div>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusBadgeClass(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Planned</div>
                        <div className="mt-0.5 font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(item.limitAmount)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Spent</div>
                        <div className="mt-0.5 font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(item.spentAmount)}</div>
                      </div>
                      <div className="col-span-2">
                        <div className="text-slate-500 dark:text-slate-400">Remaining</div>
                        <div className="mt-0.5 font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(item.remainingAmount)}</div>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Utilization</span>
                        <span className="tabular-nums text-slate-700 dark:text-slate-300">{item.utilizationPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${item.status === 'overspent' ? 'bg-red-500' : item.status === 'at-risk' ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${clampUtilization(item.utilizationPct)}%` }}
                        />
                      </div>
                    </div>

                    {canWrite ? (
                      <div className="mt-3 flex gap-2">
                        <Button
                          variant="ghost"
                          className="flex-1"
                          onClick={() => {
                            setEditingBudget(item)
                            setEditBudget({
                              category: item.category,
                              month: toMonthInput(item.monthStart),
                              limitAmount: String(item.limitAmount),
                              notes: item.notes || '',
                            })
                            setEditOpen(true)
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          className="flex-1"
                          onClick={() => setDeleteBudgetId(item._id)}
                          disabled={deleteMutation.isPending}
                        >
                          Delete
                        </Button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="min-w-[880px] w-full text-left text-sm">
                  <thead className="text-xs text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="py-2">Category</th>
                      <th className="py-2">Month</th>
                      <th className="py-2 text-right">Planned</th>
                      <th className="py-2 text-right">Spent</th>
                      <th className="py-2 text-right">Remaining</th>
                      <th className="py-2">Utilization</th>
                      <th className="py-2">Status</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {items.map((item) => (
                      <tr
                        key={item._id}
                        className="text-slate-900 hover:bg-slate-100/60 dark:text-slate-200 dark:hover:bg-slate-900/30"
                      >
                        <td className="py-2 font-medium">{item.category}</td>
                        <td className="py-2">{formatMonth(item.monthStart)}</td>
                        <td className="py-2 text-right tabular-nums">{formatCurrency(item.limitAmount)}</td>
                        <td className="py-2 text-right tabular-nums">{formatCurrency(item.spentAmount)}</td>
                        <td className="py-2 text-right tabular-nums">{formatCurrency(item.remainingAmount)}</td>
                        <td className="py-2">
                          <div className="flex min-w-[190px] items-center gap-3">
                            <div className="h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-800">
                              <div
                                className={`h-full rounded-full ${item.status === 'overspent' ? 'bg-red-500' : item.status === 'at-risk' ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                style={{ width: `${clampUtilization(item.utilizationPct)}%` }}
                              />
                            </div>
                            <span className="w-14 text-right tabular-nums text-xs">{item.utilizationPct}%</span>
                          </div>
                        </td>
                        <td className="py-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusBadgeClass(item.status)}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          {canWrite ? (
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                onClick={() => {
                                  setEditingBudget(item)
                                  setEditBudget({
                                    category: item.category,
                                    month: toMonthInput(item.monthStart),
                                    limitAmount: String(item.limitAmount),
                                    notes: item.notes || '',
                                  })
                                  setEditOpen(true)
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="danger"
                                onClick={() => setDeleteBudgetId(item._id)}
                                disabled={deleteMutation.isPending}
                              >
                                Delete
                              </Button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      <Modal open={createOpen} title="Create budget line" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate({
              category: newBudget.category,
              month: monthToDateParam(newBudget.month),
              limitAmount: Number(newBudget.limitAmount),
              notes: newBudget.notes,
            })
          }}
        >
          <Input
            label="Category"
            value={newBudget.category}
            onChange={(e) => setNewBudget((s) => ({ ...s, category: e.target.value }))}
            placeholder="e.g. Rent"
          />
          <Input
            label="Month"
            type="month"
            value={newBudget.month}
            onChange={(e) => setNewBudget((s) => ({ ...s, month: e.target.value }))}
          />
          <Input
            label="Planned amount"
            type="number"
            min="0"
            step="0.01"
            value={newBudget.limitAmount}
            onChange={(e) => setNewBudget((s) => ({ ...s, limitAmount: e.target.value }))}
          />
          <Input
            label="Notes"
            value={newBudget.notes}
            onChange={(e) => setNewBudget((s) => ({ ...s, notes: e.target.value }))}
            placeholder="Optional"
          />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button className="w-full sm:w-auto" disabled={createMutation.isPending}>{createMutation.isPending ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={editOpen}
        title="Edit budget line"
        onClose={() => {
          setEditOpen(false)
          setEditingBudget(null)
        }}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!editingBudget?._id) return

            updateMutation.mutate({
              id: editingBudget._id,
              payload: {
                category: editBudget.category,
                month: monthToDateParam(editBudget.month),
                limitAmount: Number(editBudget.limitAmount),
                notes: editBudget.notes,
              },
            })
          }}
        >
          <Input
            label="Category"
            value={editBudget.category}
            onChange={(e) => setEditBudget((s) => ({ ...s, category: e.target.value }))}
          />
          <Input
            label="Month"
            type="month"
            value={editBudget.month}
            onChange={(e) => setEditBudget((s) => ({ ...s, month: e.target.value }))}
          />
          <Input
            label="Planned amount"
            type="number"
            min="0"
            step="0.01"
            value={editBudget.limitAmount}
            onChange={(e) => setEditBudget((s) => ({ ...s, limitAmount: e.target.value }))}
          />
          <Input
            label="Notes"
            value={editBudget.notes}
            onChange={(e) => setEditBudget((s) => ({ ...s, notes: e.target.value }))}
          />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              className="w-full sm:w-auto"
              onClick={() => {
                setEditOpen(false)
                setEditingBudget(null)
              }}
            >
              Cancel
            </Button>
            <Button className="w-full sm:w-auto" disabled={updateMutation.isPending}>{updateMutation.isPending ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteBudgetId)}
        title="Delete budget line?"
        description="This budget line will no longer appear in budget performance calculations."
        confirmText="Delete"
        confirmVariant="danger"
        isConfirming={deleteMutation.isPending}
        onClose={() => {
          if (deleteMutation.isPending) return
          setDeleteBudgetId(null)
        }}
        onConfirm={() => {
          if (!deleteBudgetId) return
          deleteMutation.mutate(deleteBudgetId)
        }}
      />
    </div>
  )
}
