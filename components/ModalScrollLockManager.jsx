'use client'

import { useEffect } from 'react'
import { getBaseThemeColor, setThemeColorMeta } from '@/context/ThemeContext'

const MODAL_LOCK_SELECTOR = [
  '.modal-overlay:not([data-no-scroll-lock="true"])',
  '.ios-glass-modal',
  '[role="dialog"]:not([data-state="closed"]):not([data-no-scroll-lock="true"])',
  '[aria-modal="true"]:not([data-state="closed"]):not([data-no-scroll-lock="true"])',
].join(', ')

const BACKDROP_OVERLAY_SELECTOR = [
  '[data-vaul-overlay]:not([data-state="closed"])',
  '.modal-overlay',
  '.bottom-sheet-overlay',
  '.nrc-public-sheet-overlay',
  '.nrc-confirm-overlay',
].join(', ')

function getDimmedThemeColor(overlays, themeName) {
  if (themeName === 'dark' || !overlays.length) return getBaseThemeColor(themeName)

  const topOverlay = overlays[overlays.length - 1]
  const bg = window.getComputedStyle(topOverlay).backgroundColor || ''
  const match = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/)
  if (!match) return '#7A7A7A'

  const br = Number(match[1])
  const bgC = Number(match[2])
  const bb = Number(match[3])
  const alpha = match[4] !== undefined ? Number(match[4]) : 1

  const r = Math.round(255 * (1 - alpha) + br * alpha)
  const g = Math.round(255 * (1 - alpha) + bgC * alpha)
  const b = Math.round(255 * (1 - alpha) + bb * alpha)
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

/**
 * Automatically locks background body scroll, isolates touch gestures, and
 * syncs iOS status-bar theme-color with active modal/sheet backdrops so the
 * status bar blends seamlessly into the dimmed overlay in light mode.
 */
export default function ModalScrollLockManager() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    let isLocked = false

    const unlockBodyScroll = () => {
      document.body.classList.remove('modal-open')
      // Do not clobber fullscreen CoachChatPage's own viewport lock while it's mounted
      const isCoachOpen = Boolean(document.querySelector('.coach-shell'))
      if (!isCoachOpen) {
        if (document.body.style.overflow === 'hidden') {
          document.body.style.overflow = ''
        }
        if (document.documentElement.style.overflow === 'hidden') {
          document.documentElement.style.overflow = ''
        }
        if (document.documentElement.style.overscrollBehavior === 'none') {
          document.documentElement.style.overscrollBehavior = ''
        }
        if (document.body.style.position === 'fixed') {
          const topVal = parseInt(document.body.style.top || '0', 10)
          document.body.style.position = ''
          document.body.style.top = ''
          document.body.style.left = ''
          document.body.style.right = ''
          document.body.style.width = ''
          if (Number.isFinite(topVal) && topVal < 0) {
            window.scrollTo(0, Math.abs(topVal))
          }
        }
      }
      if (document.body.style.touchAction === 'none') {
        document.body.style.touchAction = ''
      }
      if (document.body.style.pointerEvents === 'none') {
        document.body.style.pointerEvents = ''
      }
    }

    const updateState = () => {
      const modalElements = document.querySelectorAll(MODAL_LOCK_SELECTOR)
      const hasOpenModal = modalElements.length > 0

      if (hasOpenModal && !isLocked) {
        isLocked = true
        document.body.classList.add('modal-open')
        document.body.style.overflow = 'hidden'
      } else if (!hasOpenModal) {
        if (isLocked || document.body.classList.contains('modal-open') || document.body.style.overflow === 'hidden' || document.body.style.position === 'fixed' || document.body.style.pointerEvents === 'none') {
          isLocked = false
          unlockBodyScroll()
        }
      }

      const isActiveWorkout = Boolean(document.querySelector('.fitness-active-theme'))
      const currentTheme = isActiveWorkout ? 'dark' : (document.documentElement.getAttribute('data-theme') || 'dark')
      const activeOverlays = document.querySelectorAll(BACKDROP_OVERLAY_SELECTOR)
      setThemeColorMeta(getDimmedThemeColor(activeOverlays, currentTheme))
    }

    const bodyObserver = new MutationObserver(() => {
      updateState()
    })

    bodyObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state'],
    })

    const rootObserver = new MutationObserver(() => {
      updateState()
    })

    rootObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    // Initial check
    updateState()

    // iOS Safari / standalone PWA fix: when returning to the app from background
    // (or after keyboard dismissal), WebKit can leave position:fixed bottom bars
    // composited at a stale viewport offset (floating in the middle of the screen).
    // Re-sync modal scroll lock and gently force WebKit to recomposite fixed bars.
    let resyncRaf1 = null
    let resyncRaf2 = null
    const resyncFixedViewport = () => {
      updateState()
      const fixedBars = document.querySelectorAll('.floating-nav-wrapper, .footer-actions, .global-workout-fab')
      fixedBars.forEach((el) => {
        el.style.transform = 'translate3d(0, 0.01px, 0)'
      })
      if (resyncRaf1) cancelAnimationFrame(resyncRaf1)
      if (resyncRaf2) cancelAnimationFrame(resyncRaf2)
      resyncRaf1 = requestAnimationFrame(() => {
        resyncRaf2 = requestAnimationFrame(() => {
          fixedBars.forEach((el) => {
            el.style.transform = ''
          })
          // Nudge scroll position by 0 so iOS WebKit re-anchors fixed layers to live viewport bottom
          if (!document.body.classList.contains('modal-open')) {
            window.scrollTo(window.scrollX, window.scrollY)
          }
        })
      })
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        resyncFixedViewport()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pageshow', resyncFixedViewport)
    window.addEventListener('focus', resyncFixedViewport)
    window.addEventListener('orientationchange', resyncFixedViewport)
    const vv = window.visualViewport
    if (vv) {
      vv.addEventListener('resize', resyncFixedViewport)
    }

    return () => {
      if (resyncRaf1) cancelAnimationFrame(resyncRaf1)
      if (resyncRaf2) cancelAnimationFrame(resyncRaf2)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pageshow', resyncFixedViewport)
      window.removeEventListener('focus', resyncFixedViewport)
      window.removeEventListener('orientationchange', resyncFixedViewport)
      if (vv) {
        vv.removeEventListener('resize', resyncFixedViewport)
      }
      bodyObserver.disconnect()
      rootObserver.disconnect()
      if (isLocked) {
        document.body.classList.remove('modal-open')
        document.body.style.overflow = ''
        document.body.style.touchAction = ''
      }
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark'
      setThemeColorMeta(getBaseThemeColor(currentTheme))
    }
  }, [])

  return null
}
