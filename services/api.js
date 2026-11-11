import { supabase } from '@/lib/supabase/client'

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api'

const withTimeout = (promise, ms, message) => {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

async function request(method, url, data = null, config = {}) {
  let headers = {
    'Content-Type': 'application/json',
    ...(config.headers || {}),
  }

  let activeBaseUrl = API_URL
  if (!headers.Authorization && !headers.authorization) {
    try {
      const localToken = typeof window !== 'undefined' ? localStorage.getItem('fitwork_local_token') : null
      if (localToken) {
        headers.Authorization = `Bearer ${localToken}`
        if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
          activeBaseUrl = 'http://localhost:8000'
        }
      } else {
        const res = await withTimeout(
          supabase.auth.getSession(),
          2500,
          'Supabase session timed out'
        ).catch(() => ({ data: { session: null } }))

        const session = res?.data?.session
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`
        }
      }
    } catch {}
  } else if (typeof window !== 'undefined' && String(headers.Authorization || '').includes('local-dev:')) {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      activeBaseUrl = 'http://localhost:8000'
    }
  }

  let fullUrl = url.startsWith('http') ? url : `${activeBaseUrl}${url.startsWith('/') ? '' : '/'}${url}`

  if (config.params) {
    const searchParams = new URLSearchParams()
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== null && v !== undefined) searchParams.append(k, v)
    })
    const queryString = searchParams.toString()
    if (queryString) {
      fullUrl += (fullUrl.includes('?') ? '&' : '?') + queryString
    }
  }

  const fetchOptions = {
    method,
    headers,
  }

  if (data !== null && data !== undefined) {
    fetchOptions.body = typeof data === 'string' ? data : JSON.stringify(data)
  }

  let res
  try {
    res = await fetch(fullUrl, fetchOptions)
  } catch (err) {
    const fetchErr = new Error(`Error de red: no se pudo conectar (${err.message})`)
    fetchErr.response = null
    throw fetchErr
  }

  if (!res.ok) {
    let errorData = {}
    try { errorData = await res.json() } catch {}
    const err = new Error(errorData.detail || `HTTP Error ${res.status}`)
    err.response = { status: res.status, data: errorData }
    throw err
  }

  if (res.status === 204) {
    return { data: null, status: res.status }
  }

  const responseData = await res.json()
  return { data: responseData, status: res.status }
}

const api = {
  get: (url, config) => request('GET', url, null, config),
  post: (url, data, config) => request('POST', url, data, config),
  put: (url, data, config) => request('PUT', url, data, config),
  patch: (url, data, config) => request('PATCH', url, data, config),
  delete: (url, config) => request('DELETE', url, null, config),
}

export default api
