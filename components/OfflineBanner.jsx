'use client'

import { useEffect } from 'react'
import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { useSyncStatus } from '@/hooks/useSyncStatus'

export function OfflineBanner() {
  const isOnline = useOnlineStatus()
  const { pending, syncing } = useSyncStatus()

  const showSyncing = Boolean(isOnline && syncing && pending > 0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.dispatchEvent(
      new CustomEvent('fitwork-sync-status', { detail: { syncing: showSyncing } })
    )
  }, [showSyncing])

  if (isOnline) return null

  return (
    <div style={{
      position: 'fixed',
      bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '8px 14px',
      borderRadius: '999px',
      fontSize: '13px',
      fontFamily: 'var(--font)',
      fontWeight: 500,
      boxShadow: '0 4px 20px rgba(0,0,0,0.35)',
      background: 'var(--gray-900)',
      color: 'var(--gray-300)',
      border: '1px solid var(--card-border)',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
    }}>
      <WifiOff size={14} style={{ color: 'var(--gray-400)' }} />
      {pending > 0
        ? `Sin conexión · ${pending} cambio${pending !== 1 ? 's' : ''} pendiente${pending !== 1 ? 's' : ''}`
        : 'Sin conexión'
      }
    </div>
  )
}
