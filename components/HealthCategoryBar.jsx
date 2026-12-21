'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Flame, BarChart3, Dumbbell, TrendingUp } from 'lucide-react'
import { useHaptic } from '@/hooks/useHaptic'

const HEALTH_BAR_CACHE_KEY = 'fitwork_health_bar_metrics_v1'
const HEALTH_BAR_EVENT = 'fitwork:health-bar-metrics'

export const HEALTH_CATEGORY_ORDER = [
  'dashboard',
  'workouts',
  'wellness',
  'nutrition',
  'strength',
  'weekly_summary',
  'exercises',
]

export function updateHealthBarMetrics(patch) {
  if (typeof window === 'undefined' || !patch || typeof patch !== 'object') return
  const clean = {}
  if (typeof patch.workoutsThisWeek === 'number' && patch.workoutsThisWeek >= 0) clean.workoutsThisWeek = patch.workoutsThisWeek
  if (typeof patch.weeklyTarget === 'number' && patch.weeklyTarget > 0) clean.weeklyTarget = patch.weeklyTarget
  if (typeof patch.recoveryScore === 'number') clean.recoveryScore = patch.recoveryScore
  if (typeof patch.consumedCalories === 'number' && patch.consumedCalories >= 0) clean.consumedCalories = patch.consumedCalories
  if (typeof patch.consistencyScore === 'number' && patch.consistencyScore >= 0) clean.consistencyScore = patch.consistencyScore
  if (Object.keys(clean).length === 0) return
  writeCachedBarMetrics(clean)
  window.dispatchEvent(new CustomEvent(HEALTH_BAR_EVENT, { detail: clean }))
}

function readCachedBarMetrics() {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(HEALTH_BAR_CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    // Invalidate daily metrics if from a previous calendar day
    const today = new Date().toDateString()
    if (parsed?.day !== today) {
      return {
        workoutsThisWeek: parsed?.workoutsThisWeek ?? 0,
        weeklyTarget: parsed?.weeklyTarget ?? 4,
        consistencyScore: parsed?.consistencyScore ?? 0,
      }
    }
    return parsed || {}
  } catch {
    return {}
  }
}

function writeCachedBarMetrics(patch) {
  if (typeof window === 'undefined') return
  try {
    const prev = readCachedBarMetrics()
    const next = { ...prev, ...patch, day: new Date().toDateString() }
    localStorage.setItem(HEALTH_BAR_CACHE_KEY, JSON.stringify(next))
  } catch {}
}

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
      {/* Custom FitWork iOS 26 SF-Symbol-style dumbbell */}
      <svg width="24" height="17" viewBox="0 0 28 20" fill="none">
        <defs>
          <linearGradient id="fitwork-home-db-grad" x1="2" y1="2" x2="26" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B5FF00" />
            <stop offset="55%" stopColor="#34C759" />
            <stop offset="100%" stopColor="#00C7BE" />
          </linearGradient>
        </defs>
        {/* Left outer & inner plates */}
        <rect x="1.5" y="5.5" width="3.2" height="9" rx="1.6" fill="url(#fitwork-home-db-grad)" opacity="0.88" />
        <rect x="5.4" y="2.5" width="4.1" height="15" rx="2.05" fill="url(#fitwork-home-db-grad)" />
        {/* Center grip bar */}
        <rect x="9.5" y="8.2" width="9" height="3.6" rx="1.2" fill="url(#fitwork-home-db-grad)" />
        {/* Right inner & outer plates */}
        <rect x="18.5" y="2.5" width="4.1" height="15" rx="2.05" fill="url(#fitwork-home-db-grad)" />
        <rect x="23.3" y="5.5" width="3.2" height="9" rx="1.6" fill="url(#fitwork-home-db-grad)" opacity="0.88" />
      </svg>
      <span style={{ width: 16, height: 2, borderRadius: 99, background: 'currentColor', opacity: 0.34 }} />
      <span style={{ width: 10, height: 2, borderRadius: 99, background: 'currentColor', opacity: 0.22 }} />
    </div>
  )
}

/**
 * Apple Salud (iOS 26 Liquid Glass) horizontal floating category pills switcher.
 */
export default function HealthCategoryBar({
  activeId = 'dashboard',
  workoutsThisWeek,
  weeklyTarget,
  recoveryScore,
  consumedCalories,
  consistencyScore,
  onSelect,
}) {
  const { vibrateTap } = useHaptic()
  const [cached, setCached] = useState(() => readCachedBarMetrics())
  const scrollRef = useRef(null)
  const pillRefs = useRef({})

  // Listen to live metric updates emitted by any active screen
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleMetricsUpdate = (e) => {
      if (e?.detail && typeof e.detail === 'object') {
        setCached(prev => ({ ...prev, ...e.detail }))
      }
    }
    window.addEventListener(HEALTH_BAR_EVENT, handleMetricsUpdate)
    return () => window.removeEventListener(HEALTH_BAR_EVENT, handleMetricsUpdate)
  }, [])

  // Persist any real values provided via props so all screens stay in sync
  useEffect(() => {
    const patch = {}
    if (typeof workoutsThisWeek === 'number' && workoutsThisWeek >= 0) patch.workoutsThisWeek = workoutsThisWeek
    if (typeof weeklyTarget === 'number' && weeklyTarget > 0) patch.weeklyTarget = weeklyTarget
    if (typeof recoveryScore === 'number') patch.recoveryScore = recoveryScore
    if (typeof consumedCalories === 'number' && consumedCalories >= 0) patch.consumedCalories = consumedCalories
    if (typeof consistencyScore === 'number' && consistencyScore >= 0) patch.consistencyScore = consistencyScore
    if (Object.keys(patch).length > 0) {
      writeCachedBarMetrics(patch)
      setCached(prev => ({ ...prev, ...patch }))
    }
  }, [workoutsThisWeek, weeklyTarget, recoveryScore, consumedCalories, consistencyScore])

  // Keep the active pill comfortably visible without ever resetting scroll to 0
  useEffect(() => {
    const container = scrollRef.current
    const activeEl = pillRefs.current[activeId]
    if (!container || !activeEl) return
    const cRect = container.getBoundingClientRect()
    const elRect = activeEl.getBoundingClientRect()
    const margin = 20
    if (elRect.left < cRect.left + margin) {
      container.scrollBy({
        left: elRect.left - cRect.left - margin,
        behavior: 'smooth',
      })
    } else if (elRect.right > cRect.right - margin) {
      container.scrollBy({
        left: elRect.right - cRect.right + margin,
        behavior: 'smooth',
      })
    }
  }, [activeId])

  const effectiveWorkouts = typeof workoutsThisWeek === 'number' ? workoutsThisWeek : (cached.workoutsThisWeek ?? 0)
  const effectiveTarget = typeof weeklyTarget === 'number' ? weeklyTarget : (cached.weeklyTarget ?? 4)
  const effectiveRecovery = typeof recoveryScore === 'number' ? recoveryScore : (cached.recoveryScore ?? null)
  const effectiveCalories = typeof consumedCalories === 'number' ? consumedCalories : (cached.consumedCalories ?? 0)
  const effectiveConsistency = typeof consistencyScore === 'number' ? consistencyScore : (cached.consistencyScore ?? 0)

  const handlePress = (id) => {
    vibrateTap?.()
    onSelect?.(id)
  }

  const fitnessProgress = effectiveTarget > 0 ? Math.min(1, effectiveWorkouts / effectiveTarget) : 0.25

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
      value: `${effectiveWorkouts} ${effectiveWorkouts === 1 ? 'entreno' : 'entrenos'}`,
      renderIcon: () => <MiniActivityRings progress={fitnessProgress} />,
    },
    {
      id: 'wellness',
      label: 'Bienestar',
      value: effectiveRecovery != null ? `${effectiveRecovery}%` : '– –',
      renderIcon: () => <MiniWellnessRing />,
    },
    {
      id: 'nutrition',
      label: 'Nutrición',
      value: effectiveCalories > 0 ? `${effectiveCalories.toLocaleString('es-ES')} kcal` : '– –',
      renderIcon: () => (
        <span className="health-category-pill-icon" style={{ background: 'var(--health-orange-soft)' }}>
          <Flame size={16} color="var(--health-orange)" fill="var(--health-orange)" />
        </span>
      ),
    },
    {
      id: 'strength',
      label: 'Fuerza',
      value: 'Pesos & PR',
      renderIcon: () => (
        <span className="health-category-pill-icon" style={{ background: 'var(--gold-tint)' }}>
          <TrendingUp size={16} color="var(--gold)" strokeWidth={2.2} />
        </span>
      ),
    },
    {
      id: 'weekly_summary',
      label: 'Tendencias',
      value: effectiveConsistency > 0 ? `${effectiveConsistency}%` : 'Semana',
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
      <div className="health-category-scroll" ref={scrollRef}>
        {items.map((item) => {
          const isActive = activeId === item.id
          return (
            <motion.button
              key={item.id}
              ref={(el) => {
                if (el) pillRefs.current[item.id] = el
              }}
              type="button"
              onClick={() => handlePress(item.id)}
              aria-label={item.ariaLabel || `${item.label}: ${item.value}`}
              aria-current={isActive ? 'page' : undefined}
              className={`health-category-pill${item.iconOnly ? ' is-icon-only' : ''}${isActive ? ' is-active' : ''}`}
              whileTap={{ scale: 0.96, zIndex: 5 }}
              transition={{ type: 'spring', stiffness: 520, damping: 28, mass: 0.7 }}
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
