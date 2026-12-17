'use client'

import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { SPRING_APPLE_UI } from '@/lib/motion'

/**
 * Apple Salud Sleep / Wellness 3-segment pastel hero ring + editorial headline + 2x2 indigo metric grid.
 * Directly modeled after Apple Health (iOS 26) Sleep & Vitals hero screen.
 */
export default function HealthSleepHeroRing({
  sleepHours = null,
  sleepGoal = 8,
  moodLabel = null,
  moodPct = 0,
  streak = 0,
  onEdit,
}) {
  const hasData = sleepHours != null || moodLabel != null
  const sleepRatio = sleepHours != null ? Math.max(0.15, Math.min(1, sleepHours / Math.max(1, sleepGoal))) : 1
  const moodRatio = moodPct > 0 ? Math.max(0.15, Math.min(1, moodPct / 100)) : 1
  const streakRatio = streak > 0 ? Math.max(0.2, Math.min(1, streak / 7)) : 1

  const size = 184
  const sw = 24
  const r = (size - sw) / 2 - 4
  const c = 2 * Math.PI * r

  // 3 distinct arc segments separated by crisp gaps (total ~82% of circle)
  const seg1 = c * 0.27 * (hasData ? sleepRatio : 1)
  const seg2 = c * 0.19 * (hasData ? moodRatio : 1)
  const seg3 = c * 0.34 * (hasData ? streakRatio : 1)

  const headline = hasData
    ? (sleepHours != null && sleepHours >= sleepGoal
        ? 'Tu descanso de hoy es excelente'
        : 'Resumen de tu bienestar hoy')
    : 'Sin datos de bienestar hoy'

  const subtitle = hasData
    ? `Has dormido ${sleepHours != null ? `${Number(sleepHours).toFixed(1)} h` : '—'} sobre tu objetivo de ${sleepGoal} h.${moodLabel ? ` Estado de ánimo: ${moodLabel}.` : ''}`
    : 'Registra tus horas de sueño y cómo te sientes para obtener tu puntuación de recuperación.'

  const metrics = [
    { label: 'Duración', value: sleepHours != null ? `${Number(sleepHours).toFixed(1)} h` : '– –', chevron: true },
    { label: 'Objetivo', value: `${sleepGoal} h`, chevron: false },
    { label: 'Ánimo', value: moodLabel || '– –', chevron: true },
    { label: 'Racha', value: streak > 0 ? `${streak} ${streak === 1 ? 'día' : 'días'}` : '– –', chevron: false },
  ]

  return (
    <div className="health-sleep-hero">
      <div className="health-sleep-ring-stage" aria-hidden="true">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Segment 1: Mint (Sleep duration) */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--health-sleep-mint)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${seg1} ${c}`}
            transform={`rotate(-168 ${size / 2} ${size / 2})`}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 1 }}
            transition={SPRING_APPLE_UI}
          />
          {/* Segment 2: Coral (Energy / Mood) */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--health-sleep-coral)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${seg2} ${c}`}
            transform={`rotate(-54 ${size / 2} ${size / 2})`}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 1 }}
            transition={{ ...SPRING_APPLE_UI, delay: 0.05 }}
          />
          {/* Segment 3: Periwinkle (Consistency / Recovery) */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--health-sleep-periwinkle)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${seg3} ${c}`}
            transform={`rotate(24 ${size / 2} ${size / 2})`}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 1 }}
            transition={{ ...SPRING_APPLE_UI, delay: 0.1 }}
          />
        </svg>
      </div>

      <h2 className="health-sleep-headline">{headline}</h2>
      <p className="health-sleep-subtitle">{subtitle}</p>

      <div className="health-sleep-metrics">
        {metrics.map((m, idx) => (
          <button
            key={idx}
            type="button"
            className="health-sleep-metric-item"
            onClick={onEdit}
            disabled={!onEdit}
          >
            <span className="health-sleep-metric-label">
              {m.label}
              {m.chevron && <ChevronRight size={13} strokeWidth={2.4} style={{ opacity: 0.55 }} />}
            </span>
            <span className="health-sleep-metric-val apple-tabular">{m.value}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
