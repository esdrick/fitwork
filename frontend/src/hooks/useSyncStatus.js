import { useState, useEffect, useCallback } from 'react'
import { syncQueue } from '../services/syncQueue'
import { useOnlineStatus } from './useOnlineStatus'
import api from '../services/api'

export function useSyncStatus() {
  const isOnline = useOnlineStatus()
  const [pending, setPending] = useState(0)
  const [syncing, setSyncing] = useState(false)

  const refresh = useCallback(async () => {
    const count = await syncQueue.pendingCount()
    setPending(count)
  }, [])

  const flush = useCallback(async () => {
    if (!isOnline || syncing) return
    setSyncing(true)
    try {
      const { synced } = await syncQueue.flush(api)
      if (synced > 0) await refresh()
    } finally {
      setSyncing(false)
    }
  }, [isOnline, syncing, refresh])

  // Auto-sync al reconectar
  useEffect(() => {
    if (isOnline) flush()
  }, [isOnline])

  // Revisar cola cada 10s por si algo quedó pendiente
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 10_000)
    return () => clearInterval(id)
  }, [refresh])

  return { pending, syncing, flush, refresh }
}
