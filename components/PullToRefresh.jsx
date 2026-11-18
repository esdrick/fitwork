'use client'

import { useState, useRef, useEffect } from 'react'
import { Loader2 } from 'lucide-react'

const THRESHOLD = 80
const HEADER_HEIGHT = 60

export default function PullToRefresh({ onRefresh, disabled = false, children }) {
  const [pullDistance, setPullDistance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const containerRef = useRef(null)
  const startY = useRef(null)
  const isPulling = useRef(false)
  const pullDistRef = useRef(0)
  const onRefreshRef = useRef(onRefresh)

  useEffect(() => { onRefreshRef.current = onRefresh }, [onRefresh])

  useEffect(() => {
    if (disabled) return
    const el = containerRef.current
    if (!el) return

    const onTouchStart = (e) => {
      // Ignore if a modal/sheet is open anywhere
      if (
        document.body.classList.contains('modal-open') ||
        document.querySelector('.modal-overlay, .ios-glass-modal, [role="dialog"], [aria-modal="true"]')
      ) {
        isPulling.current = false
        return
      }

      // Ignore if touch target is inside any modal, dialog, sheet, or input element
      if (
        e.target &&
        e.target.closest &&
        e.target.closest(
          '.modal, .modal-overlay, .ios-glass-modal, [role="dialog"], [aria-modal="true"], .bottom-sheet, .drawer, input, textarea, select'
        )
      ) {
        isPulling.current = false
        return
      }

      if (typeof window !== 'undefined' && window.scrollY > 0) return
      startY.current = e.touches[0].clientY
      isPulling.current = true
    }

    const onTouchMove = (e) => {
      if (!isPulling.current || startY.current === null) return

      if (
        document.body.classList.contains('modal-open') ||
        document.querySelector('.modal-overlay, .ios-glass-modal, [role="dialog"], [aria-modal="true"]')
      ) {
        isPulling.current = false
        pullDistRef.current = 0
        setPullDistance(0)
        return
      }

      if (typeof window !== 'undefined' && window.scrollY > 0) {
        isPulling.current = false
        pullDistRef.current = 0
        setPullDistance(0)
        return
      }
      const delta = e.touches[0].clientY - startY.current
      if (delta > 0) {
        e.preventDefault()
        const clamped = Math.min(delta * 0.5, THRESHOLD + 30)
        pullDistRef.current = clamped
        setPullDistance(clamped)
      }
    }

    const onTouchEnd = async () => {
      if (!isPulling.current) return
      isPulling.current = false
      const dist = pullDistRef.current
      startY.current = null
      pullDistRef.current = 0
      if (dist >= THRESHOLD) {
        setPullDistance(0)
        setRefreshing(true)
        try { await onRefreshRef.current() } finally { setRefreshing(false) }
      } else {
        setPullDistance(0)
      }
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
    }
  }, [disabled])

  const progress = Math.min(pullDistance / THRESHOLD, 1)
  const visible = !disabled && (pullDistance > 10 || refreshing)
  const label = refreshing ? 'ACTUALIZANDO...' : progress >= 1 ? 'SUELTA PARA ACTUALIZAR' : 'JALANDO...'

  return (
    <div ref={containerRef}>
      {visible && (
        <div
          aria-live="polite"
          aria-label={refreshing ? 'Actualizando' : 'Suelta para actualizar'}
          style={{
            position: 'fixed',
            top: 'calc(68px + env(safe-area-inset-top, 0px))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--gray-800)',
            border: '1px solid var(--gray-700)',
            borderRadius: '24px',
            padding: '7px 14px 7px 10px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.6)',
            opacity: refreshing ? 1 : progress,
            transition: 'opacity 0.1s',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <Loader2
            style={{
              color: 'var(--gold)',
              width: 16,
              height: 16,
              flexShrink: 0,
              animation: refreshing ? 'spin 0.8s linear infinite' : 'none',
              transform: refreshing ? 'none' : `rotate(${progress * 270}deg)`,
            }}
          />
          <span style={{
            fontSize: '11px',
            color: 'var(--gray-300)',
            fontFamily: 'var(--font-display)',
            letterSpacing: '0.8px',
          }}>
            {label}
          </span>
        </div>
      )}
      {children}
    </div>
  )
}
