import { http } from './http'

export async function apiListUsers(params, options = {}) {
  const res = await http.get('/users', { params, signal: options.signal })
  return res.data.data
}

export async function apiCreateUser(payload, options = {}) {
  const res = await http.post('/users', payload, { signal: options.signal })
  return res.data.data
}

export async function apiSetUserRole(userId, role, options = {}) {
  const res = await http.patch(`/users/${userId}/role`, { role }, { signal: options.signal })
  return res.data.data
}

export async function apiSetUserStatus(userId, status, options = {}) {
  const res = await http.patch(`/users/${userId}/status`, { status }, { signal: options.signal })
  return res.data.data
}
