'use client'

import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import { X, ChevronRight, Star, Edit2, Download, Loader2, Play, Globe } from 'lucide-react'
import { DAYS_OF_WEEK } from '@/services/routines'

const DAY_ABBR = { monday: 'Lun', tuesday: 'Mar', wednesday: 'Mié', thursday: 'Jue', friday: 'Vie', saturday: 'Sáb', sunday: 'Dom' }

// `routine` goes null the instant the parent closes the sheet, but vaul needs
// a render or two with the old content still in place to play its slide-down
// exit animation — so the last non-null props are cached and used as the
// visible content while `open` (derived from the live `routine`) is false.
export default function RoutineDetailSheet(props) {
  const { routine, container } = props
  const [cached, setCached] = useState(props)

  useEffect(() => {
    if (routine) setCached(props)
  }, [props, routine])

  const display = routine ? props : cached
  const open = !!routine

  const {
    coverUrl,
    exercises,
    isCommunity,
    isOwnPublicRoutine,
    needsUpdate,
    alreadySaved,
    copying,
    isActive,
    canEdit,
    onActivate,
    onEdit,
    onStartToday,
    onSave,
    onOpenExercise,
  } = display
  const displayRoutine = display.routine
  const onClose = props.onClose

  const [selectedDay, setSelectedDay] = useState('all')
  const [expandedKey, setExpandedKey] = useState(null)

  useEffect(() => {
    setSelectedDay('all')
    setExpandedKey(null)
  }, [displayRoutine?.id])

  const getExercise = (id) => exercises.find(e => e.id === parseInt(id))
  const getExerciseName = (id) => getExercise(id)?.name || 'Ejercicio desconocido'
  const getExerciseMuscleGroup = (id) => getExercise(id)?.muscle_group || ''
  const getExerciseDisplayMode = (ex) => {
    if (ex?.execution_mode === 'distance_time') return 'cardio'
    if (ex?.execution_mode === 'time') return 'time'
    if (ex?.execution_mode === 'sets_reps') return 'sets_reps'
    return getExerciseMuscleGroup(ex?.exercise_id) === 'Cardio' ? 'cardio' : 'sets_reps'
  }

  if (!displayRoutine) return null

  const schedule = displayRoutine.schedule || {}
  const activeDays = DAYS_OF_WEEK.filter(d => (schedule[d.value] || []).length > 0).length
  const totalEx = Object.values(schedule).reduce((total, dayExercises) => total + (dayExercises?.length || 0), 0)
  const daysToRender = selectedDay === 'all' ? DAYS_OF_WEEK : DAYS_OF_WEEK.filter(d => d.value === selectedDay)

  const eyebrow = isCommunity
    ? `@${displayRoutine.creator_username || '?'} · ${activeDays} DÍAS/SEM`
    : isActive ? `ACTIVA · ${activeDays} DÍAS/SEM` : `${activeDays} DÍAS/SEM`

  return (
    <Drawer.Root open={open} onOpenChange={(next) => { if (!next) onClose?.() }} container={container}>
      <Drawer.Portal>
        <Drawer.Overlay className="nrc-sheet-overlay" />
        <Drawer.Content className="nrc-sheet-content" aria-describedby={undefined}>
          <div className="nrc-sheet-hero" style={{ backgroundImage: `url(${coverUrl})` }}>
            <div className="nrc-sheet-hero-gradient" />
            <div className="nrc-sheet-handle-bar"><div className="nrc-sheet-handle" /></div>
            <button type="button" className="nrc-sheet-close" onClick={onClose} aria-label="Cerrar">
              <X size={16} />
            </button>
            <div className="nrc-sheet-hero-content">
              <span className="nrc-sheet-eyebrow">{eyebrow}</span>
              <Drawer.Title className="nrc-sheet-title">{displayRoutine.name}</Drawer.Title>
              <Drawer.Description className="nrc-sheet-meta">
                {totalEx} ejercicios · {activeDays} días/sem
              </Drawer.Description>
            </div>
          </div>

          <div className="nrc-sheet-day-filter">
            <button
              type="button"
              onClick={() => setSelectedDay('all')}
              className={`nrc-sheet-day-pill${selectedDay === 'all' ? ' active' : ''}`}
            >
              Todos
            </button>
            {DAYS_OF_WEEK.map(d => (
              <button
                key={d.value}
                type="button"
                onClick={() => setSelectedDay(d.value)}
                className={`nrc-sheet-day-pill${selectedDay === d.value ? ' active' : ''}`}
              >
                {DAY_ABBR[d.value]}
              </button>
            ))}
          </div>

          <div className="nrc-sheet-body">
            {daysToRender.map(day => {
              const dayExercises = schedule[day.value] || []
              const dayDesc = displayRoutine.day_descriptions?.[day.value]
              const isRest = dayExercises.length === 0

              return (
                <div key={day.value} className="nrc-sheet-day-block">
                  <div className="nrc-public-sheet-day-head">
                    <span className="nrc-public-sheet-day-name">{day.label}</span>
                    <span className="nrc-public-sheet-day-count">
                      {isRest ? 'Descanso' : `${dayExercises.length} ejercicio${dayExercises.length > 1 ? 's' : ''}`}
                    </span>
                  </div>
                  {dayDesc && <p className="nrc-public-sheet-day-desc">{dayDesc}</p>}

                  {isRest ? (
                    <p className="nrc-public-sheet-rest">Día programado de descanso</p>
                  ) : (
                    dayExercises.map((ex, i) => {
                      const key = `${day.value}-${i}`
                      const expanded = expandedKey === key
                      const mode = getExerciseDisplayMode(ex)
                      const metaText = mode === 'cardio'
                        ? `${ex.duration_minutes || 30} min`
                        : mode === 'time'
                          ? `${ex.sets} series · ${ex.work_seconds || ex.reps || 30}s trab. · ${ex.rest_seconds}s descanso`
                          : `${ex.sets} series · ${ex.reps} reps · ${ex.rest_seconds}s descanso`

                      return (
                        <div key={key} className="nrc-sheet-ex">
                          <button
                            type="button"
                            className="nrc-sheet-ex-row"
                            onClick={() => setExpandedKey(expanded ? null : key)}
                          >
                            <div className="nrc-sheet-ex-info">
                              <div className="nrc-public-sheet-ex-name">{getExerciseName(ex.exercise_id)}</div>
                              <div className="nrc-public-sheet-ex-meta">{metaText}</div>
                            </div>
                            <ChevronRight size={18} className={`nrc-sheet-ex-chevron${expanded ? ' open' : ''}`} />
                          </button>
                          <div className={`nrc-sheet-ex-panel${expanded ? ' open' : ''}`}>
                            <p className="nrc-sheet-ex-notes">{ex.notes || 'Sin notas técnicas para este ejercicio.'}</p>
                            <button type="button" className="nrc-sheet-ex-full-link" onClick={() => onOpenExercise?.(ex)}>
                              Ver técnica y vídeo <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              )
            })}
          </div>

          <div className="nrc-public-sheet-footer">
            {isCommunity ? (
              isOwnPublicRoutine ? (
                <div className="nrc-public-sheet-badge"><Globe size={15} />Tu rutina pública</div>
              ) : needsUpdate ? (
                <button type="button" className="nrc-public-sheet-cta" onClick={onSave} disabled={copying}>
                  {copying ? <Loader2 size={18} className="animate-spin" /> : <ChevronRight size={18} />}
                  {copying ? 'Actualizando...' : 'Actualización disponible'}
                </button>
              ) : alreadySaved ? (
                <div className="nrc-public-sheet-badge">✓ Ya guardada</div>
              ) : (
                <button type="button" className="nrc-public-sheet-cta" onClick={onSave} disabled={copying}>
                  {copying ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                  {copying ? 'Guardando...' : 'Guardar en mis rutinas'}
                </button>
              )
            ) : isActive ? (
              <button type="button" className="nrc-public-sheet-cta" onClick={onStartToday}>
                <Play size={18} fill="currentColor" />
                Iniciar entrenamiento de hoy
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="nrc-public-sheet-cta" style={{ flex: 1 }} onClick={onActivate}>
                  <Star size={16} fill="currentColor" />
                  Activar rutina
                </button>
                {canEdit && (
                  <button type="button" className="nrc-sheet-edit-btn" onClick={onEdit} aria-label="Editar rutina" title="Editar rutina">
                    <Edit2 size={18} />
                  </button>
                )}
              </div>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
