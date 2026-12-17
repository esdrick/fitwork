'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { X, AlertTriangle, Heart, Sparkles, CheckCircle2 } from 'lucide-react'
import { SPRING_APPLE_UI, SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'

const TONE_MAP = {
  amber: {
    headerBg: '#FFDD00',
    headerText: '#1C1C1E',
    iconColor: '#007AFF',
    DefaultIcon: AlertTriangle,
  },
  blue: {
    headerBg: '#007AFF',
    headerText: '#FFFFFF',
    iconColor: '#007AFF',
    DefaultIcon: Sparkles,
  },
  pink: {
    headerBg: '#FA2D55',
    headerText: '#FFFFFF',
    iconColor: '#FA2D55',
    DefaultIcon: Heart,
  },
  green: {
    headerBg: '#34C759',
    headerText: '#FFFFFF',
    iconColor: '#34C759',
    DefaultIcon: CheckCircle2,
  },
}

/**
 * Apple Salud dismissible notification banner (colored header strip + clean white card body).
 */
export default function HealthAlertBanner({
  visible = true,
  tone = 'amber',
  eyebrow = 'AVISO DE SALUD',
  dateLabel = 'Hoy',
  title,
  description,
  icon: CustomIcon,
  onDismiss,
  onAction,
  className = '',
}) {
  const { vibrateTap } = useHaptic()
  const config = TONE_MAP[tone] || TONE_MAP.amber
  const BodyIcon = CustomIcon || config.DefaultIcon

  const handleDismiss = (e) => {
    e.stopPropagation()
    vibrateTap?.()
    onDismiss?.()
  }

  const handleAction = () => {
    if (!onAction) return
    vibrateTap?.()
    onAction()
  }

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key="health-alert-banner"
          className={`health-alert-banner ${onAction ? 'is-interactive' : ''} ${className}`}
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0, scale: 0.96 }}
          transition={SPRING_APPLE_UI}
          onClick={handleAction}
          role={onAction ? 'button' : undefined}
          tabIndex={onAction ? 0 : undefined}
          onKeyDown={onAction ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              handleAction()
            }
          } : undefined}
        >
          <div
            className="health-alert-header"
            style={{ background: config.headerBg, color: config.headerText }}
          >
            <div className="health-alert-eyebrow">
              <AlertTriangle size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>{eyebrow}</span>
            </div>
            <div className="health-alert-header-right">
              {dateLabel && <span className="health-alert-date">{dateLabel}</span>}
              {onDismiss && (
                <motion.button
                  type="button"
                  onClick={handleDismiss}
                  className="health-alert-close"
                  aria-label="Descartar aviso"
                  whileTap={{ scale: 0.88 }}
                  transition={SPRING_PRESS}
                >
                  <X size={13} strokeWidth={2.6} />
                </motion.button>
              )}
            </div>
          </div>

          <div className="health-alert-body">
            <div className="health-alert-body-icon" style={{ color: config.iconColor }}>
              <BodyIcon size={26} strokeWidth={1.9} />
            </div>
            <div className="health-alert-body-copy">
              <div className="health-alert-title">{title}</div>
              {description && <p className="health-alert-desc">{description}</p>}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
