import { http } from './http'

export async function apiCreateRoleSession(role, options = {}) {
  const res = await http.post('/auth/session', { role }, { signal: options.signal })
  return res.data.data
}

export async function apiMe(options = {}) {
  const res = await http.get('/auth/me', { signal: options.signal })
  return res.data.data
}
