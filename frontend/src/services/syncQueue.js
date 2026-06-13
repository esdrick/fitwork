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
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const entry = { method, url, data, headers, timestamp: Date.now() }
    const req = store.add(entry)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function getAll() {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function remove(id) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).delete(id)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

async function pendingCount() {
  const items = await getAll()
  return items.length
}

// Ejecuta todos los pendientes en orden. Recibe el cliente axios.
async function flush(apiClient) {
  if (!navigator.onLine) return { synced: 0, failed: 0 }

  const items = await getAll()
  let synced = 0
  let failed = 0

  for (const item of items) {
    try {
      await apiClient({ method: item.method, url: item.url, data: item.data, headers: item.headers })
      await remove(item.id)
      synced++
    } catch (error) {
      // Error 4xx = el servidor rechazó la operación, no tiene caso reintentar
      if (error.response?.status >= 400 && error.response?.status < 500) {
        await remove(item.id)
      }
      failed++
    }
  }

  return { synced, failed }
}

export const syncQueue = { enqueue, getAll, remove, pendingCount, flush }
