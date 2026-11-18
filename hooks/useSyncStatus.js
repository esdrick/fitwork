'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { syncQueue } from '@/services/syncQueue'
import { useOnlineStatus } from './useOnlineStatus'
import api from '@/services/api'

export function useSyncStatus() {
  const isOnline = useOnlineStatus()
  const [pending, setPending] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const syncingRef = useRef(false)

  const refresh = useCallback(async () => {
    try {
      const count = await syncQueue.pendingCount()
      setPending(count)
    } catch {
      // ignore
    }
  }, [])

  const flush = useCallback(async () => {
    if (!navigator.onLine || syncingRef.current) return
    syncingRef.current = true
    setSyncing(true)
    try {
      const { synced } = await syncQueue.flush(api)
      if (synced > 0) {
        await refresh()
      } else {
        const count = await syncQueue.pendingCount()
        setPending(count)
      }
    } catch {
      // ignore
    } finally {
      syncingRef.current = false
      setSyncing(false)
    }
  }, [refresh])

  useEffect(() => {
    if (isOnline) {
      flush()
    }
  }, [isOnline, flush])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 30_000)
    return () => clearInterval(id)
  }, [refresh])

  return { pending, syncing, flush, refresh }
}
