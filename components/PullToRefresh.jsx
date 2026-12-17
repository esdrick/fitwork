'use client'

import { useState, useRef, useEffect } from 'react'
import { Loader2 } from 'lucide-react'

const THRESHOLD = 78

// Apple WWDC "Designing Fluid Interfaces" progressive rubber-band curve (§9)
function rubberband(overshoot, dimension = 180, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot))
}

export default function PullToRefresh({ onRefresh, disabled = false, children }) {
  const [pullDistance, setPullDistance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const containerRef = useRef(null)
  const startY = useRef(null)
  const isPulling = useRef(false)
  const pullDistRef = useRef(0)
  const crossedThresholdRef = useRef(false)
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
        document.querySelector('.modal-overlay, .ios-glass-modal, [role="dialog"]:not([data-state="closed"]), [aria-modal="true"]:not([data-state="closed"])')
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
        document.querySelector('.modal-overlay, .ios-glass-modal, [role="dialog"]:not([data-state="closed"]), [aria-modal="true"]:not([data-state="closed"])')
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
        const damped = rubberband(delta, 180, 0.55)
        pullDistRef.current = damped
        setPullDistance(damped)
        if (damped >= THRESHOLD && !crossedThresholdRef.current) {
          crossedThresholdRef.current = true
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try { navigator.vibrate(10) } catch {}
          }
        } else if (damped < THRESHOLD && crossedThresholdRef.current) {
          crossedThresholdRef.current = false
        }
      }
    }

    const onTouchEnd = async () => {
      if (!isPulling.current) return
      isPulling.current = false
      const dist = pullDistRef.current
      startY.current = null
      pullDistRef.current = 0
      crossedThresholdRef.current = false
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
  const visible = !disabled && pullDistance > 10

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.dispatchEvent(
      new CustomEvent('fitwork-sync-status', { detail: { syncing: refreshing } })
    )
  }, [refreshing])

  return (
    <div ref={containerRef}>
      {visible && (
        <div
          aria-live="polite"
          aria-label="Suelta para actualizar"
          style={{
            position: 'fixed',
            top: `calc(64px + env(safe-area-inset-top, 0px) + ${Math.round(progress * 12)}px)`,
            left: '50%',
            transform: `translateX(-50%) scale(${(0.75 + progress * 0.25).toFixed(3)})`,
            zIndex: 200,
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--glass-bg-elevated)',
            WebkitBackdropFilter: 'blur(18px) saturate(180%)',
            backdropFilter: 'blur(18px) saturate(180%)',
            border: '1px solid var(--glass-border-strong)',
            borderRadius: '50%',
            boxShadow: 'var(--glass-shadow), var(--glass-specular)',
            opacity: progress,
            transition: 'opacity 0.12s ease',
            pointerEvents: 'none',
          }}
        >
          <Loader2
            style={{
              color: 'var(--gray-300)',
              width: 16,
              height: 16,
              flexShrink: 0,
              transform: `rotate(${progress * 270}deg)`,
            }}
          />
        </div>
      )}
      {children}
    </div>
  )
}
