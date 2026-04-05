import { http } from './http'

export async function apiCreateBudget(payload, options = {}) {
  const res = await http.post('/budgets', payload, { signal: options.signal })
  return res.data.data
}

export async function apiUpdateBudget(id, payload, options = {}) {
  const res = await http.patch(`/budgets/${id}`, payload, { signal: options.signal })
  return res.data.data
}

export async function apiDeleteBudget(id, options = {}) {
  const res = await http.delete(`/budgets/${id}`, { signal: options.signal })
  return res.data.data
}
