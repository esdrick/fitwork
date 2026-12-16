'use client'

import { useEffect } from 'react'
import { getBaseThemeColor, setThemeColorMeta } from '@/context/ThemeContext'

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
    let prevOverflow = ''
    let prevTouchAction = ''

    const updateState = () => {
      const modalElements = document.querySelectorAll(
        '.modal-overlay, .ios-glass-modal, [role="dialog"], [aria-modal="true"]'
      )
      const hasOpenModal = modalElements.length > 0

      if (hasOpenModal && !isLocked) {
        isLocked = true
        prevOverflow = document.body.style.overflow
        prevTouchAction = document.body.style.touchAction
        document.body.classList.add('modal-open')
        document.body.style.overflow = 'hidden'
      } else if (!hasOpenModal && isLocked) {
        isLocked = false
        document.body.classList.remove('modal-open')
        document.body.style.overflow = prevOverflow || ''
        document.body.style.touchAction = prevTouchAction || ''
      }

      const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark'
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

    return () => {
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
