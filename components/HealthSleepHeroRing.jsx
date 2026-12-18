'use client'

import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { SPRING_APPLE_UI } from '@/lib/motion'

/**
 * Apple Salud Sleep / Wellness 3-segment thick pastel donut ring + editorial headline + 2x2 indigo grid.
 * Geometrically guarantees 3 equal, non-overlapping rounded gaps matching Apple Health iOS 26.
 */
export default function HealthSleepHeroRing({
  sleepHours = null,
  sleepGoal = 8,
  bedtime = '',
  wakeTime = '',
  moodLabel = null,
  onEdit,
}) {
  const hasData = sleepHours != null || moodLabel != null || Boolean(bedtime) || Boolean(wakeTime)

  const size = 196
  const sw = 32
  const center = size / 2
  const r = (size - sw) / 2 - 4
  const c = 2 * Math.PI * r

  // Each round cap extends by sw/2 on both ends (+sw total per segment).
  // Reserve 3 equal gaps of (sw + 14px) so all 3 pastel arcs have crisp 14px visual spacing with zero overlap.
  const gapPx = sw + 14
  const usable = Math.max(60, c - gapPx * 3)
  const seg1 = usable * 0.31 // Mint (top-left: Duración)
  const seg2 = usable * 0.22 // Coral (top-right: Hora de acostarse)
  const seg3 = usable * 0.47 // Periwinkle (bottom: Recuperación / Ánimo)

  const degPerPx = 360 / c
  const start1 = -176
  const start2 = start1 + (seg1 + gapPx) * degPerPx
  const start3 = start2 + (seg2 + gapPx) * degPerPx

  const headline = hasData
    ? (sleepHours != null && sleepHours >= sleepGoal
        ? 'Tu descanso de hoy es excelente'
        : 'Resumen de tu bienestar hoy')
    : 'Sin datos de bienestar hoy'

  const subtitle = hasData
    ? `Has dormido ${sleepHours != null ? `${Number(sleepHours).toFixed(1)} h` : '—'} sobre tu objetivo de ${sleepGoal} h.${moodLabel ? ` Estado de ánimo: ${moodLabel}.` : ''}`
    : 'Toca aquí para registrar a qué hora te dormiste, despertaste y cómo te sientes.'

  const metrics = [
    { label: 'Duración', value: sleepHours != null ? `${Number(sleepHours).toFixed(1)} h` : '– –', chevron: true },
    { label: 'Hora de acostarse', value: bedtime || '– –', chevron: false },
    { label: 'Despertar', value: wakeTime || '– –', chevron: false },
    { label: 'Ánimo', value: moodLabel || '– –', chevron: true },
  ]

  return (
    <div className="health-sleep-hero">
      <div
        className="health-sleep-ring-stage"
        onClick={onEdit}
        style={onEdit ? { cursor: 'pointer' } : undefined}
        role={onEdit ? 'button' : undefined}
        tabIndex={onEdit ? 0 : undefined}
        aria-label="Registrar bienestar de hoy"
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Segment 1: Mint (top-left) */}
          <motion.circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            stroke="var(--health-sleep-mint)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${seg1} ${c}`}
            transform={`rotate(${start1} ${center} ${center})`}
            initial={{ opacity: 0.45 }}
            animate={{ opacity: 1 }}
            transition={SPRING_APPLE_UI}
          />
          {/* Segment 2: Coral (top-right) */}
          <motion.circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            stroke="var(--health-sleep-coral)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${seg2} ${c}`}
            transform={`rotate(${start2} ${center} ${center})`}
            initial={{ opacity: 0.45 }}
            animate={{ opacity: 1 }}
            transition={{ ...SPRING_APPLE_UI, delay: 0.05 }}
          />
          {/* Segment 3: Periwinkle (bottom) */}
          <motion.circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            stroke="var(--health-sleep-periwinkle)"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${seg3} ${c}`}
            transform={`rotate(${start3} ${center} ${center})`}
            initial={{ opacity: 0.45 }}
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
