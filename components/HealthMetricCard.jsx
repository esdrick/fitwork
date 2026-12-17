'use client'

import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'

/**
 * Authentic Apple Salud (iOS 26) full-width metric row card ("Todos los datos" style):
 * - Colored category icon + title top-left, muted meta + chevron top-right
 * - Large tabular value + muted unit bottom-left
 * - Crisp 7-bar mini sparkline bottom-right (neutral bars + accent latest bar)
 * - Zero borders, zero heavy shadows — pure flat #FFFFFF (light) / #1C1C1E (dark).
 */
export default function HealthMetricCard({
  icon: Icon,
  category,
  accentColor = 'var(--health-orange)',
  rightMeta = '',
  value,
  unit = '',
  subtitle = '',
  bars = null, // array of 6-7 numbers
  onClick,
}) {
  const { vibrateTap } = useHaptic()

  const normalizedBars = Array.isArray(bars) && bars.length > 0
    ? (() => {
        const peak = Math.max(...bars, 1)
        return bars.map((v) => Math.max(14, Math.round((Math.max(0, v) / peak) * 100)))
      })()
    : null

  const Wrapper = onClick ? motion.div : 'div'
  const motionProps = onClick
    ? {
        whileTap: { scale: 0.985 },
        transition: SPRING_PRESS,
        onClick: () => { vibrateTap?.(); onClick() },
        role: 'button',
        tabIndex: 0,
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            vibrateTap?.()
            onClick()
          }
        },
      }
    : {}

  return (
    <Wrapper className={`health-metric-card${onClick ? ' is-interactive' : ''}`} {...motionProps}>
      <div className="health-metric-card-head">
        <span className="health-metric-card-cat" style={{ color: accentColor }}>
          {Icon && <Icon size={15} strokeWidth={2.3} />}
          <span>{category}</span>
        </span>
        {(rightMeta || onClick) && (
          <span className="health-metric-card-meta">
            {rightMeta && <span>{rightMeta}</span>}
            {onClick && <ChevronRight size={16} strokeWidth={2.2} />}
          </span>
        )}
      </div>

      <div className="health-metric-card-body">
        <div className="health-metric-card-val-wrap">
          {subtitle && <span className="health-metric-card-sub">{subtitle}</span>}
          <div className="health-metric-card-val-row">
            <span className="health-metric-card-val apple-tabular">{value}</span>
            {unit && <span className="health-metric-card-unit">{unit}</span>}
          </div>
        </div>

        {normalizedBars && (
          <div className="health-metric-sparkline" aria-hidden="true">
            {normalizedBars.map((h, idx) => {
              const isLast = idx === normalizedBars.length - 1
              return (
                <span
                  key={idx}
                  className={`health-metric-spark-bar${isLast ? ' is-accent' : ''}`}
                  style={{
                    height: `${h}%`,
                    background: isLast ? accentColor : undefined,
                  }}
                />
              )
            })}
          </div>
        )}
      </div>
    </Wrapper>
  )
}
