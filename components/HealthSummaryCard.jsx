'use client'

import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'

/**
 * Apple Salud Summary Card (Forma física / Corazón style).
 * Supports colored bullet metrics on the left, visual (rings or 3D icon) on the right,
 * a 2-column secondary metrics row, subtle ambient glow, and an editorial footer line.
 */
export default function HealthSummaryCard({
  title,
  onClick,
  glow = 'pink', // 'pink' | 'orange' | 'indigo' | 'none'
  bullets = [],  // [{ value, unit, color }]
  rightVisual = null,
  metrics = [],  // [{ label, value, sub, onClick }]
  footerText = '',
  children = null,
  className = '',
}) {
  const { vibrateTap } = useHaptic()

  const handleClick = () => {
    if (!onClick) return
    vibrateTap?.()
    onClick()
  }

  const Wrapper = onClick ? motion.div : 'div'
  const motionProps = onClick
    ? {
        whileTap: { scale: 0.985 },
        transition: SPRING_PRESS,
        onClick: handleClick,
        role: 'button',
        tabIndex: 0,
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleClick()
          }
        },
      }
    : {}

  return (
    <Wrapper
      className={`health-summary-card health-glow-${glow} ${onClick ? 'is-interactive' : ''} ${className}`}
      {...motionProps}
    >
      {/* Header row */}
      <div className="health-summary-head">
        <span className="health-summary-title">{title}</span>
        {onClick && <ChevronRight size={17} strokeWidth={2.3} className="health-summary-chevron" />}
      </div>

      {/* Main split row: colored metric bullets + visual */}
      {(bullets.length > 0 || rightVisual) && (
        <div className="health-summary-main">
          {bullets.length > 0 && (
            <div className="health-summary-bullets">
              {bullets.map((item, i) => (
                <div key={i} className="health-summary-bullet-row">
                  <span
                    className="health-summary-dot"
                    style={{ background: item.color }}
                    aria-hidden="true"
                  />
                  <span className="health-summary-bullet-val apple-tabular">{item.value}</span>
                  {item.unit && (
                    <span className="health-summary-bullet-unit">{item.unit}</span>
                  )}
                </div>
              ))}
            </div>
          )}
          {rightVisual && <div className="health-summary-visual">{rightVisual}</div>}
        </div>
      )}

      {/* 2-column secondary metrics */}
      {metrics.length > 0 && (
        <div className="health-summary-metrics-grid">
          {metrics.map((m, idx) => (
            <div
              key={idx}
              className={`health-summary-metric-col ${m.onClick ? 'is-clickable' : ''}`}
              onClick={m.onClick ? (e) => { e.stopPropagation(); vibrateTap?.(); m.onClick() } : undefined}
            >
              <span className="health-summary-metric-label">{m.label}</span>
              <span className="health-summary-metric-value apple-tabular">{m.value}</span>
              {m.sub && <span className="health-summary-metric-sub">{m.sub}</span>}
            </div>
          ))}
        </div>
      )}

      {children}

      {footerText && (
        <p className="health-summary-footer">{footerText}</p>
      )}
    </Wrapper>
  )
}
