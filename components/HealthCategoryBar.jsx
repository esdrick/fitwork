'use client'

import { motion } from 'framer-motion'
import { Flame, Heart, BarChart3, Dumbbell } from 'lucide-react'
import { SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'

function MiniActivityRings({ progress = 0.65 }) {
  const p1 = Math.max(0.12, Math.min(1, progress))
  const p2 = Math.max(0.12, Math.min(1, progress * 0.85))
  const p3 = Math.max(0.12, Math.min(1, progress * 0.7))

  const ring = (r, pct, stroke, track) => {
    const c = 2 * Math.PI * r
    return (
      <>
        <circle cx="14" cy="14" r={r} fill="none" stroke={track} strokeWidth="2.5" />
        <circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </>
    )
  }

  return (
    <svg width="32" height="32" viewBox="0 0 28 28" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
      {ring(11.5, p1, '#FA2D55', 'rgba(250, 45, 85, 0.20)')}
      {ring(8.2, p2, '#92E82A', 'rgba(146, 232, 42, 0.22)')}
      {ring(4.9, p3, '#00D4FF', 'rgba(0, 212, 255, 0.22)')}
    </svg>
  )
}

function MiniWellnessRing() {
  return (
    <svg width="30" height="30" viewBox="0 0 28 28" aria-hidden="true">
      {/* 3-segment pastel ring inspired by Apple Health Sleep/Wellness */}
      <circle
        cx="14"
        cy="14"
        r="10"
        fill="none"
        stroke="#A8E6DC"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeDasharray="17 63"
        transform="rotate(-145 14 14)"
      />
      <circle
        cx="14"
        cy="14"
        r="10"
        fill="none"
        stroke="#F9C3BE"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeDasharray="12 63"
        transform="rotate(-40 14 14)"
      />
      <circle
        cx="14"
        cy="14"
        r="10"
        fill="none"
        stroke="#B7C1F7"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeDasharray="24 63"
        transform="rotate(28 14 14)"
      />
    </svg>
  )
}

function MiniSummaryGlyph() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3.5 }} aria-hidden="true">
      <Heart size={18} fill="#FA2D55" color="#FA2D55" strokeWidth={2} />
      <span style={{ width: 16, height: 2, borderRadius: 99, background: 'currentColor', opacity: 0.32 }} />
      <span style={{ width: 10, height: 2, borderRadius: 99, background: 'currentColor', opacity: 0.22 }} />
    </div>
  )
}

/**
 * Apple Salud (iOS 26 Liquid Glass) horizontal floating category pills switcher.
 */
export default function HealthCategoryBar({
  activeId = 'dashboard',
  workoutsThisWeek = 0,
  weeklyTarget = 4,
  recoveryScore = null,
  consumedCalories = 0,
  consistencyScore = 0,
  onSelect,
}) {
  const { vibrateTap } = useHaptic()

  const handlePress = (id) => {
    vibrateTap?.()
    onSelect?.(id)
  }

  const fitnessProgress = weeklyTarget > 0 ? Math.min(1, workoutsThisWeek / weeklyTarget) : 0.25

  const items = [
    {
      id: 'dashboard',
      iconOnly: true,
      ariaLabel: 'Resumen principal',
      renderIcon: () => <MiniSummaryGlyph />,
    },
    {
      id: 'workouts',
      label: 'Forma física',
      value: `${workoutsThisWeek} ${workoutsThisWeek === 1 ? 'entreno' : 'entrenos'}`,
      renderIcon: () => <MiniActivityRings progress={fitnessProgress} />,
    },
    {
      id: 'wellness',
      label: 'Bienestar',
      value: recoveryScore != null ? `${recoveryScore}%` : '– –',
      renderIcon: () => <MiniWellnessRing />,
    },
    {
      id: 'nutrition',
      label: 'Nutrición',
      value: consumedCalories > 0 ? `${consumedCalories.toLocaleString('es-ES')} kcal` : '– –',
      renderIcon: () => (
        <span className="health-category-pill-icon" style={{ background: 'var(--health-orange-soft)' }}>
          <Flame size={16} color="var(--health-orange)" fill="var(--health-orange)" />
        </span>
      ),
    },
    {
      id: 'weekly_summary',
      label: 'Tendencias',
      value: consistencyScore > 0 ? `${consistencyScore}%` : 'Semana',
      renderIcon: () => (
        <span className="health-category-pill-icon" style={{ background: 'var(--health-pink-soft)' }}>
          <BarChart3 size={16} color="var(--health-pink)" strokeWidth={2.2} />
        </span>
      ),
    },
    {
      id: 'exercises',
      label: 'Ejercicios',
      value: 'Biblioteca',
      renderIcon: () => (
        <span className="health-category-pill-icon" style={{ background: 'var(--gold-tint)' }}>
          <Dumbbell size={16} color="var(--gold)" strokeWidth={2.2} />
        </span>
      ),
    },
  ]

  return (
    <div className="health-category-bar-wrap" role="navigation" aria-label="Categorías de salud">
      <div className="health-category-scroll">
        {items.map((item) => {
          const isActive = activeId === item.id
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => handlePress(item.id)}
              aria-label={item.ariaLabel || `${item.label}: ${item.value}`}
              aria-current={isActive ? 'page' : undefined}
              className={`health-category-pill${item.iconOnly ? ' is-icon-only' : ''}${isActive ? ' is-active' : ''}`}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PRESS}
            >
              {item.renderIcon()}
              {!item.iconOnly && (
                <span className="health-category-pill-text">
                  <span className="health-category-pill-label">{item.label}</span>
                  <span className="health-category-pill-value">{item.value}</span>
                </span>
              )}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
