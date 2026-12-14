'use client'

import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import { X, Moon, Dumbbell } from 'lucide-react'
import { formatDuration } from '@/services/workouts'

// `date` goes null the instant the parent closes the sheet, but vaul needs a
// render or two with the old content in place to play its slide-down exit
// animation — so the last non-null props stay cached and are shown while
// `open` (derived from the live `date`) is already false.
export default function WellnessDaySheet({ date, log, workout, isToday, moodMeta, onClose }) {
  const [cached, setCached] = useState({ date, log, workout, isToday, moodMeta })

  useEffect(() => {
    if (date) setCached({ date, log, workout, isToday, moodMeta })
  }, [date, log, workout, isToday, moodMeta])

  const open = !!date
  const display = date ? { date, log, workout, isToday, moodMeta } : cached

  if (!display.date) return null

  const mood = display.moodMeta?.(display.log?.mood)
  const hasCheckIn = !!(display.log?.hours || display.log?.mood)
  const hasAnything = hasCheckIn || !!display.workout || !!display.log?.soreness_level

  return (
    <Drawer.Root open={open} onOpenChange={(next) => { if (!next) onClose?.() }}>
      <Drawer.Portal>
        <Drawer.Overlay className="wellness-sheet-overlay" />
        <Drawer.Content className="wellness-sheet-content" aria-describedby={undefined}>
          <div className="wellness-sheet-handle-bar"><div className="wellness-sheet-handle" /></div>
          <button type="button" className="wellness-sheet-close" onClick={onClose} aria-label="Cerrar">
            <X size={16} strokeWidth={1.75} />
          </button>

          <div className="wellness-sheet-header">
            <Drawer.Title className="wellness-sheet-title" style={{ textTransform: 'capitalize' }}>
              {display.log?.formattedDate}
            </Drawer.Title>
            {display.isToday && <span className="wellness-sheet-today-badge">Hoy</span>}
          </div>

          {hasCheckIn ? (
            <div className="wellness-sheet-stats">
              <div className="wellness-sheet-stat">
                <div className="wellness-sheet-stat-label">Sueño</div>
                <div className="wellness-sheet-stat-value">
                  {display.log?.hours ? `${display.log.hours}h` : '—'}
                </div>
                {display.log?.sleep_start && display.log?.sleep_end && (
                  <div className="wellness-sheet-stat-sub">{display.log.sleep_start} → {display.log.sleep_end}</div>
                )}
              </div>
              <div className="wellness-sheet-stat" style={{ borderLeft: '1px solid var(--card-border)' }}>
                <div className="wellness-sheet-stat-label">Ánimo</div>
                <div className="wellness-sheet-stat-value">
                  {mood?.label || '—'}
                </div>
              </div>
            </div>
          ) : !hasAnything ? (
            <div className="wellness-sheet-empty">
              <Moon size={20} strokeWidth={1.75} style={{ color: 'var(--gray-500)', marginBottom: 8 }} />
              <p>Sin registro de check-in este día.</p>
            </div>
          ) : null}

          {display.workout && (
            <div className="wellness-sheet-workout-chip">
              <Dumbbell size={15} strokeWidth={1.75} />
              <span>
                {display.workout.title || `${display.workout.exerciseCount} ejercicio${display.workout.exerciseCount === 1 ? '' : 's'}`}
                {' · '}{formatDuration(display.workout.durationMin)}
              </span>
            </div>
          )}

          {(display.log?.soreness_level || display.log?.pain_areas?.length > 0) && (
            <div className="wellness-sheet-soreness">
              Molestia{display.log.soreness_level ? ` ${display.log.soreness_level}/5` : ''}
              {display.log.pain_areas?.length > 0 ? ` · ${display.log.pain_areas.join(', ')}` : ''}
            </div>
          )}

          {display.log?.notes && (
            <div className="wellness-sheet-notes">«{display.log.notes}»</div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
