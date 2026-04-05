import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { apiDashboardInsights } from '../api/insights'
import { Card } from '../components/Card'
import { Skeleton } from '../components/Skeleton'
import { formatCurrency, formatDate } from '../utils/format'
import { getTailwindTextColor } from '../utils/twColor'
import { buildCategorySeries, buildTrendSeries } from '../utils/insights'

function DashboardTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
      <div className="mb-1 text-slate-500 dark:text-slate-400">{label}</div>
      <div className="space-y-1">
        {payload.map((p) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-3">
            <span className="text-slate-600 dark:text-slate-300">{p.dataKey}</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{formatCurrency(p.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ExpensePieTooltip({ active, payload }) {
  if (!active || !payload?.length) return null

  const p = payload[0]
  const name = p?.name || p?.payload?.name || 'Category'
  const value = p?.value ?? 0

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
      <div className="mb-1 text-slate-500 dark:text-slate-400">{name}</div>
      <div className="font-medium text-slate-900 dark:text-slate-100">{formatCurrency(value)}</div>
    </div>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()

  const query = useQuery({
    queryKey: ['insights', 'dashboard'],
    queryFn: ({ signal }) => apiDashboardInsights({ granularity: 'month' }, { signal }),
    staleTime: 60_000,
    placeholderData: (previousData) => previousData,
  })

  const totals = query.data?.totals
  const metrics = query.data?.metrics
  const recent = query.data?.recentActivity || []

  const axisColor = useMemo(() => getTailwindTextColor('text-slate-500 dark:text-slate-400'), [])
  const incomeColor = useMemo(() => getTailwindTextColor('text-green-600'), [])
  const expenseColor = useMemo(() => getTailwindTextColor('text-red-600'), [])

  const trends = useMemo(() => {
    const series = buildTrendSeries(query.data?.trends)
    return series.length > 12 ? series.slice(-12) : series
  }, [query.data])

  const pieColors = useMemo(
    () =>
      ['text-blue-600', 'text-blue-500', 'text-sky-500', 'text-cyan-500', 'text-indigo-500', 'text-blue-400'].map((cls) =>
        getTailwindTextColor(cls)
      ),
    []
  )

  const expensePie = useMemo(() => {
    const series = buildCategorySeries(query.data?.categoryTotals, { limit: 24 })
      .map((row) => ({ name: row.category, value: Number(row.expense || 0) }))
      .filter((row) => row.value > 0)

    series.sort((a, b) => b.value - a.value)
    const top = series.slice(0, 6)
    const rest = series.slice(6)
    const restTotal = rest.reduce((sum, r) => sum + r.value, 0)
    if (restTotal > 0) top.push({ name: 'Other', value: restTotal })
    return top
  }, [query.data])

  const empty = useMemo(() => {
    const recent = query.data?.recentActivity || []
    return query.isSuccess && recent.length === 0
  }, [query.isSuccess, query.data])

  return (
    <div className="space-y-4">
      <div>
        <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">Dashboard</div>
        <div className="text-sm text-slate-600 dark:text-slate-400">High-level financial insights (aggregation, not CRUD)</div>
      </div>

      {query.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : query.isError ? (
        <Card title="Error" subtitle="Could not load insights">
          <div className="text-sm text-slate-700 dark:text-slate-300">Try again in a moment.</div>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Card title="Total Income" subtitle="Sum of income transactions">
            <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(totals.totalIncome)}
            </div>
          </Card>
          <Card title="Total Expenses" subtitle="Sum of expense transactions">
            <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(totals.totalExpenses)}
            </div>
          </Card>
          <Card title="Net Balance" subtitle="Income - Expenses">
            <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(totals.netBalance)}
            </div>
          </Card>
        </div>
      )}

      {query.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : query.isError ? null : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Card title="Savings Rate" subtitle="Net balance as % of income">
            <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.savingsRate}%
            </div>
          </Card>
          <Card title="Expense Ratio" subtitle="Expenses as % of income">
            <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.expenseRatio}%
            </div>
          </Card>
          <Card title="Largest Expense" subtitle="Highest single expense transaction">
            <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(metrics.largestExpense)}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Transactions analyzed: {metrics.totalTransactions}
            </div>
          </Card>
        </div>
      )}

      {!query.isLoading && !query.isError && metrics?.comparisons?.currentBucket ? (
        <Card title="Trend Comparison" subtitle="Current bucket vs previous bucket">
          <div className="grid gap-3 text-sm text-slate-700 dark:text-slate-300 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Income change</div>
              <div className="text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.comparisons.incomeChangePct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Expense change</div>
              <div className="text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.comparisons.expenseChangePct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Net change</div>
              <div className="text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.comparisons.netChangePct}%
              </div>
            </div>
          </div>
        </Card>
      ) : (
        null
      )}

      {empty ? (
        <Card title="Empty state" subtitle="No transactions available yet">
          <div className="text-sm text-slate-700 dark:text-slate-300">
            Add transactions (Admin) to unlock analytics and trends.
          </div>
        </Card>
      ) : null}

      {!query.isLoading && !query.isError && !empty ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card title="Trend" subtitle="Income vs expenses (last 12 buckets)">
            <div className="overflow-x-auto">
              <div className="h-52 min-w-[460px] sm:h-56 sm:min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trends} margin={{ left: 8, right: 8, top: 10, bottom: 0 }}>
                    <XAxis dataKey="bucket" stroke={axisColor} fontSize={12} />
                    <YAxis stroke={axisColor} fontSize={12} tickFormatter={(v) => `${Math.round(v)}`} />
                    <Tooltip content={<DashboardTooltip />} />
                    <Legend />
                    <Line type="monotone" dataKey="income" stroke={incomeColor} strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="expense" stroke={expenseColor} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>

          <Card title="Category breakdown" subtitle="Expenses by category (click to drill down)">
            <div className="overflow-x-auto">
              <div className="h-52 min-w-[360px] sm:h-56 sm:min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip content={<ExpensePieTooltip />} />
                    <Pie
                      data={expensePie}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={46}
                      outerRadius={78}
                      paddingAngle={2}
                      onClick={(entry) => {
                        const category = entry?.name
                        if (!category || category === 'Other') return
                        navigate(`/transactions?type=expense&category=${encodeURIComponent(category)}`)
                      }}
                    >
                      {expensePie.map((entry, idx) => (
                        <Cell key={entry.name} fill={pieColors[idx % pieColors.length]} cursor="pointer" />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {expensePie.length ? (
              <div className="mt-3 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                {expensePie.map((row, idx) => (
                  <div key={row.name} className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2 text-slate-600 dark:text-slate-400">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: pieColors[idx % pieColors.length] }}
                      />
                      <span className="truncate">{row.name}</span>
                    </div>
                    <div className="tabular-nums text-slate-900 dark:text-slate-200">{formatCurrency(row.value)}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-slate-600 dark:text-slate-400">No expenses to visualize yet.</div>
            )}
          </Card>
        </div>
      ) : null}

      {!query.isLoading && !query.isError && recent.length > 0 ? (
        <Card title="Recent activity" subtitle="Latest transactions">
          <div className="space-y-2 md:hidden">
            {recent.slice(0, 6).map((tx) => (
              <article
                key={tx._id}
                className="rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(tx.date)}</div>
                    <div className="mt-0.5 text-sm font-medium capitalize text-slate-900 dark:text-slate-100">{tx.type}</div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(tx.amount)}
                  </div>
                </div>
                <div className="mt-2 text-sm text-slate-800 dark:text-slate-200">{tx.category}</div>
                <div className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{tx.description || '—'}</div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-[620px] w-full text-left text-sm">
              <thead className="text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-2">Date</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Category</th>
                  <th className="py-2 text-right">Amount</th>
                  <th className="py-2">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {recent.slice(0, 6).map((tx) => (
                  <tr
                    key={tx._id}
                    className="text-slate-900 hover:bg-slate-100/60 dark:text-slate-200 dark:hover:bg-slate-900/30"
                  >
                    <td className="py-2 whitespace-nowrap">{formatDate(tx.date)}</td>
                    <td className="py-2 capitalize">{tx.type}</td>
                    <td className="py-2">{tx.category}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(tx.amount)}</td>
                    <td className="py-2 max-w-[280px] truncate text-slate-600 sm:max-w-[420px] dark:text-slate-300">
                      {tx.description || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
