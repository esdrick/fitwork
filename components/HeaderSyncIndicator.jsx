'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'

export default function HeaderSyncIndicator({ active = false }) {
  const [queueSyncing, setQueueSyncing] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleSync = (e) => {
      setQueueSyncing(Boolean(e?.detail?.syncing))
    }
    window.addEventListener('fitwork-sync-status', handleSync)
    return () => window.removeEventListener('fitwork-sync-status', handleSync)
  }, [])

  if (!active && !queueSyncing) return null

  return (
    <span
      className="header-sync-indicator"
      role="status"
      aria-label="Sincronizando"
      title="Sincronizando"
    >
      <Loader2 size={14} className="animate-spin" />
    </span>
  )
}
