'use client'

import { useEffect } from 'react'

/**
 * Automatically locks background body scroll and isolates touch gestures
 * whenever any modal, bottom sheet, or dialog is active in the DOM.
 */
export default function ModalScrollLockManager() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    let isLocked = false
    let prevOverflow = ''
    let prevTouchAction = ''

    const updateLock = () => {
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
    }

    const observer = new MutationObserver(() => {
      updateLock()
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })

    // Initial check
    updateLock()

    return () => {
      observer.disconnect()
      if (isLocked) {
        document.body.classList.remove('modal-open')
        document.body.style.overflow = ''
        document.body.style.touchAction = ''
      }
    }
  }, [])

  return null
}
