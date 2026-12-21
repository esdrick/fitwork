'use client'

import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import { X, ChevronRight, Check } from 'lucide-react'

// `isOpen` goes false the instant the parent closes the sheet, but vaul needs
// a render or two with the old content still in place to play its slide-down
// exit animation — so the last non-null data stays cached and is shown while
// the drawer is already closing.
export default function SessionSelectorSheet({
  isOpen,
  data,
  onClose,
  onSelectSession,
  getMuscleGroups,
  getDayLabel,
  daysOfWeek,
  container,
}) {
  const [cached, setCached] = useState(data)

  useEffect(() => {
    if (isOpen && data) setCached(data)
  }, [isOpen, data])

  const display = isOpen ? data : cached
  if (!display) return null

  const {
    routine,
    pendingSessions,
    todayDayName,
    todayEx,
    isTodayRest,
    isTodayCompleted = false,
    completedSessionDays = [],
  } = display
  const completedSet = new Set(completedSessionDays)
  const showTodayPriority = !isTodayRest && !isTodayCompleted
  const todayMuscles = showTodayPriority ? getMuscleGroups(todayEx) : []
  const routineDays = (daysOfWeek || []).filter(d => (routine?.schedule?.[d.value] || []).length > 0)
  const hasPrioritySessions = (pendingSessions?.length > 0) || showTodayPriority
  const subtitle = isTodayRest
    ? 'Hoy es día de descanso. Puedes adelantar o recuperar una sesión.'
    : isTodayCompleted
      ? (pendingSessions?.length > 0
          ? 'Ya realizaste la sesión de hoy antes esta semana. Tienes sesiones pendientes por recuperar.'
          : 'Ya realizaste la sesión programada para hoy esta semana. Puedes adelantar o repetir otra.')
      : pendingSessions?.length > 0
        ? 'Tienes sesiones anteriores pendientes. ¿Cuál deseas realizar hoy?'
        : 'Elige la sesión de hoy o cualquier otro día de tu rutina.'

  return (
    <Drawer.Root open={isOpen} onOpenChange={(next) => { if (!next) onClose?.() }} container={container}>
      <Drawer.Portal>
        <Drawer.Overlay className="session-sheet-overlay" />
        <Drawer.Content className="session-sheet-content" aria-describedby={undefined}>
          <div className="session-sheet-handle-bar">
            <div className="session-sheet-handle" />
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="session-sheet-close">
            <X size={18} strokeWidth={1.75} />
          </button>

          <div className="session-sheet-header">
            <Drawer.Title className="session-sheet-title">Seleccionar sesión</Drawer.Title>
            <Drawer.Description className="session-sheet-subtitle">
              {subtitle}
            </Drawer.Description>
          </div>

          <div className="session-sheet-body">
            {/* 1. Sesiones pendientes en cola y 2. Sesión programada para hoy */}
            {hasPrioritySessions && (
              <div className="session-sheet-list">
                {pendingSessions?.map((ps, idx) => {
                  const title = ps.muscleGroups?.length > 0
                    ? ps.muscleGroups.join(', ')
                    : ps.label
                  const isPrimary = idx === 0

                  return (
                    <button
                      key={ps.dayName}
                      type="button"
                      className="session-sheet-row"
                      onClick={() => onSelectSession(ps.dayName)}
                    >
                      <div className="session-sheet-row-main">
                        <div className="session-sheet-eyebrow">
                          <span className="session-sheet-tag session-sheet-tag-accent">EN COLA</span>
                          <span className="session-sheet-dot" aria-hidden="true">·</span>
                          <span className="session-sheet-day">{ps.label}</span>
                        </div>
                        <div className="session-sheet-muscles">{title}</div>
                        <div className="session-sheet-meta">
                          {ps.count} {ps.count === 1 ? 'ejercicio' : 'ejercicios'} · Pendiente
                        </div>
                      </div>
                      {isPrimary ? (
                        <span className="session-sheet-cta">Hacer hoy</span>
                      ) : (
                        <ChevronRight size={18} strokeWidth={1.75} className="session-sheet-chevron" aria-hidden="true" />
                      )}
                    </button>
                  )
                })}

                {showTodayPriority && (
                  <button
                    type="button"
                    className="session-sheet-row"
                    onClick={() => onSelectSession(todayDayName)}
                  >
                    <div className="session-sheet-row-main">
                      <div className="session-sheet-eyebrow">
                        <span className="session-sheet-tag">HOY</span>
                        <span className="session-sheet-dot" aria-hidden="true">·</span>
                        <span className="session-sheet-day">{getDayLabel(todayDayName)}</span>
                      </div>
                      <div className="session-sheet-muscles">
                        {todayMuscles?.length > 0 ? todayMuscles.join(', ') : `${todayEx.length} ejercicios`}
                      </div>
                      <div className="session-sheet-meta">
                        {todayEx.length} {todayEx.length === 1 ? 'ejercicio' : 'ejercicios'} · Programada
                      </div>
                    </div>
                    {(!pendingSessions || pendingSessions.length === 0) ? (
                      <span className="session-sheet-cta">Hacer hoy</span>
                    ) : (
                      <ChevronRight size={18} strokeWidth={1.75} className="session-sheet-chevron" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* 3. Selector minimalista de cualquier otro día de la rutina */}
            {routineDays.length > 0 && (
              <div className={hasPrioritySessions ? 'session-sheet-other' : 'session-sheet-other session-sheet-other-first'}>
                <div className="session-sheet-section-label">
                  O elige otra sesión de tu rutina
                </div>
                <div className="session-sheet-day-list">
                  {routineDays.map(d => {
                    const exs = routine?.schedule?.[d.value] || []
                    const isDone = completedSet.has(d.value)
                    return (
                      <button
                        key={d.value}
                        type="button"
                        className="session-sheet-day-row"
                        onClick={() => onSelectSession(d.value)}
                      >
                        <span className="session-sheet-day-left">
                          <span className="session-sheet-day-name">{d.label}</span>
                          {isDone && (
                            <span className="session-sheet-day-done">
                              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                              Lista
                            </span>
                          )}
                        </span>
                        <span className="session-sheet-day-right">
                          <span className="session-sheet-day-count">
                            {exs.length} {exs.length === 1 ? 'ejercicio' : 'ejercicios'}
                          </span>
                          <ChevronRight size={16} strokeWidth={1.75} className="session-sheet-chevron" aria-hidden="true" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
