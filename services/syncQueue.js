export class OfflineQueuedError extends Error {
  constructor() {
    super('Sin conexión — el cambio se guardará al reconectar')
    this.queued = true
  }
}

const DB_NAME = 'fitwork-sync'
const DB_VERSION = 1
const STORE = 'queue'

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('indexedDB not available'))
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (e) => {
      const db = e.target.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
      }
    }
    req.onsuccess = (e) => resolve(e.target.result)
    req.onerror = () => reject(req.error)
  })
}

async function enqueue(method, url, data = null, headers = {}) {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      const entry = { method, url, data, headers, timestamp: Date.now() }
      const req = store.add(entry)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.warn('[SyncQueue] enqueue skipped:', err.message)
  }
}

async function getAll() {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const req = tx.objectStore(STORE).getAll()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } catch { return [] }
}

async function remove(id) {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const req = tx.objectStore(STORE).delete(id)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch {}
}

async function pendingCount() {
  const items = await getAll()
  return items.length
}

async function flush(apiClient) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { synced: 0, failed: 0 }

  const items = await getAll()
  let synced = 0
  let failed = 0

  for (const item of items) {
    try {
      await apiClient({ method: item.method, url: item.url, data: item.data, headers: item.headers })
      await remove(item.id)
      synced++
    } catch (error) {
      if (error.response?.status >= 400 && error.response?.status < 500) {
        await remove(item.id)
      }
      failed++
    }
  }

  return { synced, failed }
}

export const syncQueue = { enqueue, getAll, remove, pendingCount, flush }
