'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { motion, AnimatePresence, useDragControls } from 'framer-motion'
import { MODAL_BACKDROP_VARIANTS, SHEET_VARIANTS, SPRING_PRESS } from '@/lib/motion'

export default function BottomSheet({ isOpen, onClose, title, subtitle, rightAction, children }) {
  const dragControls = useDragControls()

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

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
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
  }, [isOpen, onClose])

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="bottom-sheet-overlay"
          className="bottom-sheet-overlay"
          variants={MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          onTouchMove={(e) => {
            if (e.target === e.currentTarget) e.preventDefault()
          }}
        >
          <motion.div
            key="bottom-sheet-content"
            className="bottom-sheet-content ios26-sheet"
            variants={SHEET_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.35 }}
            style={{ touchAction: 'pan-y' }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 140 || info.velocity.y > 700) {
                onClose?.()
              }
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* iOS 26 Top Bar — drag-to-dismiss ONLY from this header area, never while scrolling body */}
            <div
              className="ios26-sheet-topbar"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                if (e.target.closest('button')) return
                dragControls.start(e)
              }}
            >
              <motion.button
                type="button"
                className="ios26-sheet-glass-btn"
                onClick={onClose}
                aria-label="Cerrar"
                whileTap={{ scale: 0.91 }}
                transition={SPRING_PRESS}
              >
                <X size={20} strokeWidth={2} />
              </motion.button>
              {rightAction ? <div>{rightAction}</div> : <span />}
            </div>

            {title && (
              <div
                className="ios26-sheet-header"
                style={{ touchAction: 'none' }}
                onPointerDown={(e) => dragControls.start(e)}
              >
                <h3 className="ios26-sheet-title">{title}</h3>
                {subtitle && <p className="ios26-sheet-subtitle">{subtitle}</p>}
              </div>
            )}

            <div className="bottom-sheet-body ios26-sheet-body">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
