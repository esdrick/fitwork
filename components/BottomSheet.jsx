'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'

export default function BottomSheet({ isOpen, onClose, title, children }) {
  useEffect(() => {
    if (!isOpen) return

    const scrollY = window.scrollY
    const html = document.documentElement
    const body = document.body

    const prevHtmlOverflow = html.style.overflow
    const prevHtmlOverscroll = html.style.overscrollBehavior
    const prevBodyPosition = body.style.position
    const prevBodyTop = body.style.top
    const prevBodyLeft = body.style.left
    const prevBodyRight = body.style.right
    const prevBodyWidth = body.style.width
    const prevBodyOverflow = body.style.overflow

    html.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'

    return () => {
      html.style.overflow = prevHtmlOverflow === 'hidden' ? '' : prevHtmlOverflow
      html.style.overscrollBehavior = prevHtmlOverscroll === 'none' ? '' : prevHtmlOverscroll
      body.style.position = prevBodyPosition === 'fixed' ? '' : prevBodyPosition
      body.style.top = prevBodyPosition === 'fixed' ? '' : prevBodyTop
      body.style.left = prevBodyPosition === 'fixed' ? '' : prevBodyLeft
      body.style.right = prevBodyPosition === 'fixed' ? '' : prevBodyRight
      body.style.width = prevBodyPosition === 'fixed' ? '' : prevBodyWidth
      body.style.overflow = prevBodyOverflow === 'hidden' ? '' : prevBodyOverflow
      window.scrollTo(0, scrollY)
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div
      className="bottom-sheet-overlay"
      onClick={onClose}
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) e.preventDefault()
      }}
    >
      <div 
        className="bottom-sheet-content" 
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="bottom-sheet-handle-bar">
          <div className="bottom-sheet-handle" />
        </div>
        
        {title && (
          <div className="bottom-sheet-header">
            <h3 className="bottom-sheet-title">{title}</h3>
            <button className="bottom-sheet-close-btn" onClick={onClose} aria-label="Cerrar">
              <X size={20} />
            </button>
          </div>
        )}

        <div className="bottom-sheet-body">
          {children}
        </div>
      </div>
    </div>
  )
}
