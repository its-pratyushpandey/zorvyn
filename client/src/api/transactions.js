import { http } from './http'

export async function apiListTransactions(params, options = {}) {
  const res = await http.get('/transactions', { params, signal: options.signal })
  return res.data.data
}

export async function apiCreateTransaction(payload, options = {}) {
  const res = await http.post('/transactions', payload, { signal: options.signal })
  return res.data.data
}

export async function apiUpdateTransaction(id, payload, options = {}) {
  const res = await http.patch(`/transactions/${id}`, payload, { signal: options.signal })
  return res.data.data
}

export async function apiDeleteTransaction(id, options = {}) {
  const res = await http.delete(`/transactions/${id}`, { signal: options.signal })
  return res.data.data
}
