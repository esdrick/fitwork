'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronRight, Flame, Calendar, Dumbbell, Clock } from 'lucide-react'
import { buildWorkoutHeatmap, formatTonnage } from '@/lib/strengthAnalytics'
import { SPRING_APPLE_UI, SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'

const DAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

function formatFullDay(date) {
  if (!date) return ''
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(date)
}

/**
 * GitHub-style Workout Activity Heatmap Card.
 * Inspired by iOS dark/light minimal pill-bar grids:
 * - Left: weekly goal progress ("2/5 días de entreno") + streak badge
 * - Right (or full-width in expanded mode): 8 or 16 week heatmap grid
 * - Interactive tap on any cell reveals exact day workout stats.
 */
export default function WorkoutHeatmapCard({
  workouts = [],
  weeklyTarget = 5,
  defaultWeeks = 8,
  allowExpand = true,
  title = 'Esta semana',
  onHeaderClick,
  onNavigateStrength,
  compact = false,
}) {
  const { vibrateTap } = useHaptic()
  const [weeks, setWeeks] = useState(defaultWeeks)
  const [selectedKey, setSelectedKey] = useState(null)

  const heatmap = useMemo(
    () => buildWorkoutHeatmap(workouts, { weeks, weeklyTarget }),
    [workouts, weeks, weeklyTarget]
  )

  const selectedCell = useMemo(() => {
    if (!selectedKey) return null
    for (const col of heatmap.columns) {
      const found = col.days.find(d => d.dateKey === selectedKey)
      if (found) return found
    }
    return null
  }, [heatmap, selectedKey])

  const handleCellSelect = (cell) => {
    if (cell.isFuture) return
    vibrateTap?.()
    setSelectedKey(prev => (prev === cell.dateKey ? null : cell.dateKey))
  }

  const handleToggleWeeks = () => {
    vibrateTap?.()
    setWeeks(prev => (prev === 8 ? 16 : 8))
    setSelectedKey(null)
  }

  const isWide = weeks > 8

  return (
    <div className={`workout-heatmap-card${compact ? ' is-compact' : ''}`}>
      <div className={`workout-heatmap-top${isWide ? ' is-stacked' : ''}`}>
        {/* Left metric block: "Esta semana >  2/5  días de entreno" */}
        <div className="workout-heatmap-meta">
          <button
            type="button"
            className="workout-heatmap-eyebrow-btn"
            onClick={() => {
              vibrateTap?.()
              onHeaderClick?.()
            }}
            disabled={!onHeaderClick}
          >
            <span>{title}</span>
            {onHeaderClick && <ChevronRight size={14} strokeWidth={2.2} />}
          </button>

          <div className="workout-heatmap-score-row">
            <span className="workout-heatmap-score-main">{heatmap.thisWeekActiveDays}</span>
            <span className="workout-heatmap-score-sep">/</span>
            <span className="workout-heatmap-score-target">{heatmap.weeklyTarget}</span>
          </div>

          <span className="workout-heatmap-sublabel">días de entreno</span>

          <div className="workout-heatmap-badges">
            {heatmap.activeWeeksStreak > 0 && (
              <span className="workout-heatmap-pill">
                <Flame size={11} strokeWidth={2.2} />
                {heatmap.activeWeeksStreak} {heatmap.activeWeeksStreak === 1 ? 'sem' : 'sems'}
              </span>
            )}
            <span className="workout-heatmap-pill is-muted">
              {heatmap.activeDaysInWindow} {heatmap.activeDaysInWindow === 1 ? 'día' : 'días'}
            </span>
          </div>
        </div>

        {/* Right (or below when expanded): GitHub-style pill-bar heatmap grid */}
        <div className="workout-heatmap-grid-wrap">
          <div className="workout-heatmap-grid-shell">
            {isWide && (
              <div className="workout-heatmap-day-axis" aria-hidden="true">
                {DAY_LABELS.map((lbl, idx) => (
                  <span key={idx} className="workout-heatmap-day-axis-lbl">
                    {idx % 2 === 0 ? lbl : ''}
                  </span>
                ))}
              </div>
            )}

            <div
              className="workout-heatmap-columns"
              style={{ '--hm-cols': weeks }}
              role="grid"
              aria-label={`Actividad de entrenamientos de las últimas ${weeks} semanas`}
            >
              {heatmap.columns.map((col) => (
                <div key={col.weekIndex} className="workout-heatmap-col" role="row">
                  {col.days.map((cell) => {
                    const isSelected = selectedKey === cell.dateKey
                    return (
                      <motion.button
                        key={cell.dateKey}
                        type="button"
                        role="gridcell"
                        disabled={cell.isFuture}
                        onClick={() => handleCellSelect(cell)}
                        whileTap={cell.isFuture ? undefined : { scale: 0.84 }}
                        transition={SPRING_PRESS}
                        title={`${formatFullDay(cell.date)}${cell.count > 0 ? ` · ${cell.count} entreno${cell.count > 1 ? 's' : ''}` : ' · Descanso'}`}
                        aria-label={`${formatFullDay(cell.date)}: ${cell.count > 0 ? `${cell.count} entrenamientos` : 'sin entrenamiento'}`}
                        aria-pressed={isSelected}
                        className={[
                          'workout-heatmap-cell',
                          `lvl-${cell.level}`,
                          cell.isToday ? 'is-today' : '',
                          cell.isFuture ? 'is-future' : '',
                          isSelected ? 'is-selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="workout-heatmap-caption-row">
            <span className="workout-heatmap-caption">
              {weeks} últimas semanas
            </span>
            <div className="workout-heatmap-caption-actions">
              <div className="workout-heatmap-legend" aria-hidden="true">
                <span className="workout-heatmap-legend-dot lvl-0" />
                <span className="workout-heatmap-legend-dot lvl-1" />
                <span className="workout-heatmap-legend-dot lvl-2" />
                <span className="workout-heatmap-legend-dot lvl-3" />
                <span className="workout-heatmap-legend-dot lvl-4" />
              </div>
              {allowExpand && (
                <button
                  type="button"
                  onClick={handleToggleWeeks}
                  className="workout-heatmap-range-btn"
                >
                  {weeks === 8 ? '16 sem' : '8 sem'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Day Inspector */}
      <AnimatePresence initial={false}>
        {selectedCell && (
          <motion.div
            key={selectedCell.dateKey}
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -4 }}
            transition={SPRING_APPLE_UI}
            style={{ overflow: 'hidden' }}
          >
            <div className="workout-heatmap-inspector">
              <div className="workout-heatmap-inspector-head">
                <span className="workout-heatmap-inspector-date">
                  <Calendar size={13} />
                  {formatFullDay(selectedCell.date)}
                </span>
                <span className={`workout-heatmap-inspector-tag${selectedCell.count > 0 ? ' is-done' : ''}`}>
                  {selectedCell.count > 0
                    ? `${selectedCell.count} ${selectedCell.count === 1 ? 'sesión' : 'sesiones'}`
                    : 'Descanso'}
                </span>
              </div>

              {selectedCell.count > 0 ? (
                <div className="workout-heatmap-inspector-stats">
                  <span>
                    <Dumbbell size={12} />
                    {selectedCell.totalSets} series
                  </span>
                  {selectedCell.totalVolume > 0 && (
                    <span>{formatTonnage(selectedCell.totalVolume)}</span>
                  )}
                  {selectedCell.totalMinutes > 0 && (
                    <span>
                      <Clock size={12} />
                      {selectedCell.totalMinutes} min
                    </span>
                  )}
                </div>
              ) : (
                <p className="workout-heatmap-inspector-empty">
                  Sin entrenamientos registrados este día.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {onNavigateStrength && (
        <button
          type="button"
          onClick={() => {
            vibrateTap?.()
            onNavigateStrength()
          }}
          className="card-cta"
          style={{ marginTop: 12 }}
        >
          <Dumbbell className="w-4 h-4" />
          <span>Progreso de fuerza y pesos</span>
          <ChevronRight className="w-4 h-4" style={{ marginLeft: 'auto', color: 'var(--gray-500)' }} />
        </button>
      )}
    </div>
  )
}
