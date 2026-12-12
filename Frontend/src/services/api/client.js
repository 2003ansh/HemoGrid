import axios from 'axios'
import { useAuthStore } from '../../store/authStore'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://hemogrid-suv1.onrender.com/api/v1'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshPromise = null

function isAuthPath(url = '') {
  return ['/auth/otp/', '/auth/refresh', '/auth/logout'].some((part) => url.includes(part))
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (!original || error.response?.status !== 401 || original._retry || isAuthPath(original.url)) {
      return Promise.reject(error)
    }

    const refreshToken = useAuthStore.getState().refreshToken
    if (!refreshToken) {
      useAuthStore.getState().clear()
      return Promise.reject(error)
    }

    original._retry = true
    try {
      refreshPromise ??= axios
        .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
        .then((response) => response.data.data)
      const session = await refreshPromise
      refreshPromise = null
      useAuthStore.getState().setAuth(session)
      original.headers.Authorization = `Bearer ${session.accessToken}`
      return api(original)
    } catch (refreshError) {
      refreshPromise = null
      useAuthStore.getState().clear()
      return Promise.reject(refreshError)
    }
  },
)

export function errorMessage(error) {
  const data = error.response?.data
  const details = Array.isArray(data?.errors)
    ? data.errors
        .map((item) => item.message)
        .filter(Boolean)
        .join('. ')
    : ''
  return details || data?.message || error.message || 'Something went wrong. Please try again.'
}
