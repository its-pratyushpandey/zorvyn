import axios from 'axios'
import toast from 'react-hot-toast'
import { useAuthStore } from '../stores/authStore'

const defaultBaseURL = import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1'

const normalizeApiBaseUrl = (value) => {
  const fallback = defaultBaseURL
  if (!value) return fallback

  const trimmed = String(value).trim().replace(/\/+$/, '')
  if (!trimmed) return fallback

  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`
}

const baseURL = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL)
const timeout = Number(import.meta.env.VITE_API_TIMEOUT_MS || 15_000)

export const http = axios.create({
  baseURL,
  timeout,
})

http.interceptors.request.use((config) => {
  const { accessToken, user } = useAuthStore.getState()
  config.headers = config.headers || {}

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  } else if (user?.email) {
    // Legacy fallback (demo/assignment mode)
    config.headers['X-User-Email'] = user.email
  }
  return config
})

http.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err.response?.status
    const message = err.response?.data?.message || 'Request failed'

    if (status === 401) {
      const { accessToken, logout } = useAuthStore.getState()
      // Only treat 401 as "session expired" if we actually had a token.
      if (accessToken) {
        logout()
        toast.error(message)
      }
    }
    return Promise.reject(err)
  }
)
