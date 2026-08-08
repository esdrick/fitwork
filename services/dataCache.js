const CACHE_PREFIX = 'fitwork_cache_'

export const dataCache = {
  set(key, data, ttlMinutes = 60) {
    if (typeof window === 'undefined') return
    try {
      const item = {
        data,
        expiry: Date.now() + ttlMinutes * 60 * 1000,
      }
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(item))
    } catch {}
  },

  get(key) {
    if (typeof window === 'undefined') return null
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + key)
      if (!raw) return null
      const item = JSON.parse(raw)
      if (Date.now() > item.expiry) {
        localStorage.removeItem(CACHE_PREFIX + key)
        return null
      }
      return item.data
    } catch {
      return null
    }
  },

  remove(key) {
    if (typeof window === 'undefined') return
    try {
      localStorage.removeItem(CACHE_PREFIX + key)
    } catch {}
  },
}

export function cacheGet(key) {
  return dataCache.get(key)
}

export function cacheSet(key, data, ttlMinutes = 60) {
  return dataCache.set(key, data, ttlMinutes)
}

export function cacheRemove(key) {
  return dataCache.remove(key)
}
