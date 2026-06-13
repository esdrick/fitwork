const PREFIX = 'fw_cache_'
const TTL = 24 * 60 * 60 * 1000

export function cacheSet(key, data) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ data, ts: Date.now() }))
  } catch {}
}

export function cacheGet(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return null
    const { data, ts } = JSON.parse(raw)
    if (Date.now() - ts > TTL) { localStorage.removeItem(PREFIX + key); return null }
    return data
  } catch { return null }
}
