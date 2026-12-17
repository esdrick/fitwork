'use client'

import { useEffect } from 'react'
import { WifiOff } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { useSyncStatus } from '@/hooks/useSyncStatus'
import { SPRING_LIQUID } from '@/lib/motion'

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

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          key="offline-banner"
          initial={{ opacity: 0, y: 18, x: '-50%', scale: 0.92 }}
          animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
          exit={{ opacity: 0, y: 14, x: '-50%', scale: 0.94 }}
          transition={SPRING_LIQUID}
          style={{
            position: 'fixed',
            bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
            left: '50%',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 16px',
            borderRadius: '999px',
            fontSize: '13px',
            fontFamily: 'var(--font)',
            fontWeight: 500,
            background: 'var(--glass-bg-elevated)',
            WebkitBackdropFilter: 'var(--glass-blur-elevated)',
            backdropFilter: 'var(--glass-blur-elevated)',
            boxShadow: 'var(--glass-shadow-elevated), var(--glass-specular)',
            color: 'var(--white)',
            border: '1px solid var(--glass-border-strong)',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          <WifiOff size={14} style={{ color: 'var(--gold)' }} />
          {pending > 0
            ? `Sin conexión · ${pending} cambio${pending !== 1 ? 's' : ''} pendiente${pending !== 1 ? 's' : ''}`
            : 'Sin conexión'
          }
        </motion.div>
      )}
    </AnimatePresence>
  )
}
