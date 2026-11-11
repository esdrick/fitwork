import axios from 'axios'
import { supabase } from '../lib/supabaseClient'

const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
})

const withTimeout = (promise, ms, message) => {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

api.interceptors.request.use(async (config) => {
  try {
    const localToken = typeof window !== 'undefined' ? localStorage.getItem('fitwork_local_token') : null
    if (localToken) {
      if (!config.headers?.Authorization) {
        config.headers.Authorization = `Bearer ${localToken}`
      }
      if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        config.baseURL = 'http://localhost:8000'
      }
      return config
    }
  } catch {}

  if (config.headers?.Authorization) {
    return config
  }

  const { data: { session } } = await withTimeout(
    supabase.auth.getSession(),
    2500,
    'Supabase session timed out'
  ).catch(() => ({ data: { session: null } }))
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

const isRetryable = (error) => {
  if (!error.response) return true // network error / server sleeping
  return error.response.status === 503 || error.response.status === 502
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    if (!config || config._retryCount >= 1 || !isRetryable(error)) {
      return Promise.reject(error)
    }
    config._retryCount = (config._retryCount || 0) + 1
    await new Promise(resolve => setTimeout(resolve, 4000))
    return api(config)
  }
)

export default api
