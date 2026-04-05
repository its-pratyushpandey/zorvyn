import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar, Legend } from 'recharts'

import { apiAnalyticsInsights } from '../api/insights'
import { Card } from '../components/Card'
import { Skeleton } from '../components/Skeleton'
import { formatCurrency } from '../utils/format'
import { getTailwindTextColor } from '../utils/twColor'
import { buildCategorySeries, buildTrendSeries } from '../utils/insights'

function AnalyticsTooltip({ active, payload, label }) {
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

export function AnalyticsPage() {
  const [granularity, setGranularity] = useState('month')

  const selectClassName =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-700'

  const query = useQuery({
    queryKey: ['insights', 'analytics', granularity],
    queryFn: ({ signal }) => apiAnalyticsInsights({ granularity }, { signal }),
    staleTime: 60_000,
    placeholderData: (previousData) => previousData,
  })

  const axisColor = getTailwindTextColor('text-slate-500 dark:text-slate-400')
  const incomeColor = getTailwindTextColor('text-green-600')
  const expenseColor = getTailwindTextColor('text-red-600')

  const trends = useMemo(() => buildTrendSeries(query.data?.trends || []), [query.data?.trends])
  const categories = useMemo(
    () => buildCategorySeries(query.data?.categoryTotals || [], { limit: 8 }),
    [query.data?.categoryTotals]
  )
  const isEmpty = trends.length === 0 && categories.length === 0

  if (query.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-80" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <Card title="Error" subtitle="Could not load analytics">
        <div className="text-sm text-slate-700 dark:text-slate-300">Try again later.</div>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">Analytics</div>
          <div className="text-sm text-slate-600 dark:text-slate-400">Trends and category breakdowns (aggregation pipelines)</div>
        </div>

        <label className="block w-full sm:w-auto">
          <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Granularity</div>
          <select
            className={`w-full sm:w-auto ${selectClassName}`}
            value={granularity}
            onChange={(e) => setGranularity(e.target.value)}
          >
            <option value="month">Month</option>
            <option value="week">Week</option>
          </select>
        </label>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Monthly trend" subtitle="Income vs expenses">
          <div className="overflow-x-auto">
            <div className="h-56 min-w-[460px] sm:h-64 sm:min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends} margin={{ left: 8, right: 8, top: 10, bottom: 0 }}>
                  <XAxis dataKey="bucket" stroke={axisColor} fontSize={12} />
                  <YAxis stroke={axisColor} fontSize={12} tickFormatter={(v) => `${Math.round(v)}`} />
                  <Tooltip content={<AnalyticsTooltip />} />
                  <Legend />
                  <Line type="monotone" dataKey="income" stroke={incomeColor} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="expense" stroke={expenseColor} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        <Card title="Category totals" subtitle="Top categories">
          <div className="overflow-x-auto">
            <div className="h-56 min-w-[460px] sm:h-64 sm:min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} margin={{ left: 8, right: 8, top: 10, bottom: 0 }}>
                  <XAxis dataKey="category" stroke={axisColor} fontSize={12} />
                  <YAxis stroke={axisColor} fontSize={12} tickFormatter={(v) => `${Math.round(v)}`} />
                  <Tooltip content={<AnalyticsTooltip />} />
                  <Legend />
                  <Bar dataKey="income" fill={incomeColor} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" fill={expenseColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      </div>

      {isEmpty ? (
        <Card title="Empty state" subtitle="No recent activity">
          <div className="text-sm text-slate-700 dark:text-slate-300">Add transactions first to populate analytics.</div>
        </Card>
      ) : null}
    </div>
  )
}
