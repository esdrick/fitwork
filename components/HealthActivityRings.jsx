'use client'

import { motion } from 'framer-motion'
import { SPRING_APPLE_UI } from '@/lib/motion'

const DEFAULT_RINGS = [
  { key: 'move', value: 0, color: '#FA2D55', track: 'rgba(250, 45, 85, 0.18)', symbol: '→' },
  { key: 'exercise', value: 0, color: '#92E82A', track: 'rgba(146, 232, 42, 0.20)', symbol: '»' },
  { key: 'stand', value: 0, color: '#00D4FF', track: 'rgba(0, 212, 255, 0.18)', symbol: '↑' },
]

/**
 * Authentic Apple Salud / Fitness 3-ring concentric activity indicator.
 * - Uses critically damped spring physics (no artificial overshoot).
 * - Respects prefers-reduced-motion via MotionConfig.
 */
export default function HealthActivityRings({
  rings,
  size = 108,
  strokeWidth,
  showArrows = true,
  className = '',
}) {
  const normalized = (rings && rings.length === 3 ? rings : DEFAULT_RINGS).map((r, idx) => ({
    ...DEFAULT_RINGS[idx],
    ...r,
    pct: Math.max(0.03, Math.min(1, Number(r.value) || 0)),
  }))

  const sw = strokeWidth ?? Math.round(size * 0.092)
  const gap = Math.max(2, Math.round(size * 0.028))
  const center = size / 2
  const outerRadius = center - sw / 2 - 2
  const radii = [
    outerRadius,
    outerRadius - sw - gap,
    outerRadius - (sw + gap) * 2,
  ]

  return (
    <div
      className={`health-rings-wrap ${className}`}
      style={{ width: size, height: size, position: 'relative', flexShrink: 0 }}
      role="img"
      aria-label="Anillos de actividad"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${center} ${center})`}>
          {normalized.map((ring, idx) => {
            const r = radii[idx]
            const circ = 2 * Math.PI * r
            const targetOffset = circ * (1 - ring.pct)
            return (
              <g key={ring.key || idx}>
                <circle
                  cx={center}
                  cy={center}
                  r={r}
                  fill="none"
                  stroke={ring.track}
                  strokeWidth={sw}
                />
                <motion.circle
                  cx={center}
                  cy={center}
                  r={r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  initial={{ strokeDashoffset: circ }}
                  animate={{ strokeDashoffset: targetOffset }}
                  transition={{ ...SPRING_APPLE_UI, delay: idx * 0.06 }}
                />
              </g>
            )
          })}
        </g>

        {showArrows && size >= 150 && (
          <g aria-hidden="true">
            {normalized.map((ring, idx) => {
              const r = radii[idx]
              const yPos = center - r
              return (
                <text
                  key={`arrow-${ring.key || idx}`}
                  x={center}
                  y={yPos}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0B0B0D"
                  fontSize={Math.max(8, Math.round(sw * 0.72))}
                  fontWeight="800"
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {ring.symbol}
                </text>
              )
            })}
          </g>
        )}
      </svg>
    </div>
  )
}
