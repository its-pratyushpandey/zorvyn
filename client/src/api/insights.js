import { http } from './http'

export async function apiDashboardInsights(params, options = {}) {
  const res = await http.get('/insights/dashboard', { params, signal: options.signal })
  return res.data.data
}

export async function apiAnalyticsInsights(params, options = {}) {
  const res = await http.get('/insights/analytics', { params, signal: options.signal })
  return res.data.data
}

export async function apiBudgetPerformanceInsights(params, options = {}) {
  const res = await http.get('/insights/budgets', { params, signal: options.signal })
  return res.data.data
}
