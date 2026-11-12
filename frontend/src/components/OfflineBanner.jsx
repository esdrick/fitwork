'use client'

import { useEffect, useState } from 'react'
import { WifiOff, Wifi, RefreshCw } from 'lucide-react'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useSyncStatus } from '../hooks/useSyncStatus'

export function OfflineBanner() {
  const isOnline = useOnlineStatus()
  const { pending, syncing } = useSyncStatus()
  const [visible, setVisible] = useState(false)
  const [justReconnected, setJustReconnected] = useState(false)
  const [wasOffline, setWasOffline] = useState(false)

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true)
      setJustReconnected(false)
      setVisible(true)
    } else if (wasOffline) {
      setJustReconnected(true)
      const timer = setTimeout(() => {
        setVisible(false)
        setJustReconnected(false)
        setWasOffline(false)
      }, 2500)
      return () => clearTimeout(timer)
    }
  }, [isOnline, wasOffline])

  const showSyncing = isOnline && syncing && pending > 0

  if (!visible && !showSyncing) return null

  const bgColor = justReconnected || showSyncing ? 'var(--gold)' : 'var(--gray-800)'
  const textColor = justReconnected || showSyncing ? 'var(--btn-text)' : 'var(--gray-300)'
  const borderColor = justReconnected || showSyncing ? 'var(--gold)' : 'var(--gray-700)'

  let content
  if (showSyncing) {
    content = <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Sincronizando {pending} cambio{pending !== 1 ? 's' : ''}...</>
  } else if (justReconnected) {
    content = <><Wifi size={14} /> Conexión restaurada</>
  } else {
    content = (
      <>
        <WifiOff size={14} />
        {pending > 0
          ? `Sin conexión · ${pending} cambio${pending !== 1 ? 's' : ''} pendiente${pending !== 1 ? 's' : ''}`
          : 'Sin conexión · mostrando datos guardados'
        }
      </>
    )
  }

  return (
    <div style={{
      position: 'fixed',
      bottom: '80px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '10px 18px',
      borderRadius: '999px',
      fontSize: '13px',
      fontFamily: 'var(--font-body)',
      fontWeight: 500,
      boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
      transition: 'background 0.3s ease, color 0.3s ease',
      background: bgColor,
      color: textColor,
      border: `1px solid ${borderColor}`,
      whiteSpace: 'nowrap',
    }}>
      {content}
    </div>
  )
}
