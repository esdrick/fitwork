import axios from 'axios'
import { supabase } from '../lib/supabaseClient'

const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
})

api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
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
