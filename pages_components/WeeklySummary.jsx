'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { workoutService, formatDate, formatDuration } from '@/services/workouts'
import { routineService } from '@/services/routines'
import { exerciseService } from '@/services/exercises'
import { cacheGet, cacheSet } from '@/services/dataCache'
import PullToRefresh from '@/components/PullToRefresh'
import WeeklySummaryCard from '@/components/WeeklySummaryCard'
import { getActivityIcon } from '@/components/ExtraWorkoutModal'
import {
  DEFAULT_WEIGHT_KG,
  isExtraWorkout,
  getWorkoutDisplayTitle,
  getWorkoutCalories,
  decodeNotesMeta,
} from '@/lib/calories'
import {
  computeWeeklySummary,
  getOffsetWeekRange,
  formatWeekSpanLabel,
  buildCoachWeeklyPrompt,
} from '@/lib/weeklySummary'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Sun,
  Moon,
  User,
  LogOut,
  Sparkles,
  Trophy,
  Calendar,
  RotateCcw,
} from 'lucide-react'

const parseRoutinesHelper = (routinesData) =>
  (routinesData || []).map((r) => {
    try {
      const s = JSON.parse(r.description)
      if (s?.schedule) return { ...r, schedule: s.schedule, description: s.description || '' }
    } catch {}
    return { ...r, schedule: {} }
  })

const unpackWorkout = (w) => {
  if (!w) return w
  if (typeof w.notes === 'string' && w.notes.includes('<!--FITWORK_META:')) {
    const meta = decodeNotesMeta(w.notes)
    return { ...w, ...meta }
  }
  return w
}

const readDashCache = () => {
  try {
    if (typeof window === 'undefined') return null
    const raw = localStorage.getItem('fitwork_dashboard_cache')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export default function WeeklySummary({
  navigateTo,
  onLogout,
  previousPage = 'dashboard',
  initialWeekOffset = 0,
  onWeekOffsetChange,
  onAskCoach,
}) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [weekOffset, setWeekOffset] = useState(() => Math.min(0, Number(initialWeekOffset) || 0))
  const [allWorkouts, setAllWorkouts] = useState(() => {
    const cached = cacheGet('all_workouts_history') || readDashCache()?.workouts
    return Array.isArray(cached) ? cached.map(unpackWorkout) : []
  })
  const [routines, setRoutines] = useState(() => {
    const cr = cacheGet('routines_raw')
    if (cr) return parseRoutinesHelper(cr)
    const dashRoutines = readDashCache()?.routines
    return Array.isArray(dashRoutines) ? dashRoutines : []
  })
  const [exercises, setExercises] = useState(() => cacheGet('exercises') || readDashCache()?.exercises || [])
  const [loading, setLoading] = useState(() => {
    const hasWorkouts = Boolean(cacheGet('all_workouts_history') || readDashCache()?.workouts)
    const hasRoutines = Boolean(cacheGet('routines_raw') || readDashCache()?.routines)
    return !(hasWorkouts && hasRoutines)
  })
  const [expandedWorkoutId, setExpandedWorkoutId] = useState(null)

  const activeRoutineId = useMemo(() => {
    if (user?.active_routine_id !== undefined && user?.active_routine_id !== null) {
      return parseInt(user.active_routine_id)
    }
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('activeRoutineId')
      return stored ? parseInt(stored) : null
    }
    return null
  }, [user?.active_routine_id])

  const userWeightKg = useMemo(() => {
    const w = parseFloat(user?.weight_kg)
    return w > 0 ? w : DEFAULT_WEIGHT_KG
  }, [user?.weight_kg])

  useEffect(() => {
    const capped = Math.min(0, Number(initialWeekOffset) || 0)
    setWeekOffset(capped)
  }, [initialWeekOffset])

  const changeWeek = (nextOffset) => {
    const capped = Math.min(0, nextOffset)
    setWeekOffset(capped)
    setExpandedWorkoutId(null)
    onWeekOffsetChange?.(capped)
  }

  const loadData = useCallback(async (forceSpinner = false) => {
    if (forceSpinner) setLoading(true)
    try {
      const ce = cacheGet('exercises')
      const fetchExPromise =
        ce && ce.length > 0 && !forceSpinner
          ? Promise.resolve(ce)
          : exerciseService.getAll().catch(() => ce || [])

      const [workoutsList, routinesList, exercisesList] = await Promise.all([
        workoutService.getAll(),
        routineService.getAll(),
        fetchExPromise,
      ])

      const normalizedWorkouts = (workoutsList || []).map(unpackWorkout)
      setAllWorkouts(normalizedWorkouts)
      setRoutines(parseRoutinesHelper(routinesList))
      setExercises(exercisesList || [])

      cacheSet('all_workouts_history', normalizedWorkouts)
      cacheSet('routines_raw', routinesList)
      if (exercisesList && exercisesList.length > 0) cacheSet('exercises', exercisesList)
    } catch {
      // Mantiene datos en caché si falla la red
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData(false)
  }, [loadData])

  const { startDate, endDate } = useMemo(() => getOffsetWeekRange(weekOffset), [weekOffset])
  const weekSpanLabel = useMemo(() => formatWeekSpanLabel(startDate, endDate), [startDate, endDate])

  const weekWorkouts = useMemo(() => {
    return (allWorkouts || []).filter((w) => {
      if (!w?.date) return false
      const d = new Date(w.date)
      return d >= startDate && d <= endDate
    })
  }, [allWorkouts, startDate, endDate])

  const summary = useMemo(() => {
    return computeWeeklySummary({
      weekOffset,
      workouts: weekWorkouts,
      allWorkoutsHistory: allWorkouts,
      routines,
      activeRoutineId,
      exercises,
      userWeightKg,
    })
  }, [weekOffset, weekWorkouts, allWorkouts, routines, activeRoutineId, exercises, userWeightKg])

  const coachSuggestions = useMemo(() => {
    if (summary.isCurrentWeek) {
      if (summary.adherence.missedSessionsCount > 0) {
        return [
          'Recuperar días atrasados',
          'Qué priorizar hoy',
          'Evaluar carga actual',
        ]
      }
      return [
        'Organizar días restantes',
        'Evaluar mi volumen',
        'Qué músculo priorizar',
      ]
    }

    if (summary.tier === 'elite' || summary.tier === 'good') {
      return [
        'Aplicar sobrecarga progresiva',
        'Evaluar volumen y fatiga',
        'Ajustes para subir nivel',
      ]
    }

    return [
      'Cómo retomar el ritmo',
      'Adaptar rutina a menos días',
      'Compensar músculos faltantes',
    ]
  }, [summary])

  const handleConsultCoach = (customQuestion = '') => {
    const prompt = buildCoachWeeklyPrompt(summary, customQuestion)
    if (typeof onAskCoach === 'function') {
      onAskCoach(prompt, weekOffset)
    } else {
      navigateTo('coach')
    }
  }

  const getExerciseName = (id, embeddedEx) => {
    if (embeddedEx?.name) return embeddedEx.name
    return exercises.find((e) => parseInt(e.id) === parseInt(id))?.name || 'Ejercicio'
  }

  const backTarget =
    previousPage && previousPage !== 'weekly_summary' && previousPage !== 'coach'
      ? previousPage
      : 'dashboard'

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button className="icon-btn" onClick={() => navigateTo(backTarget)} title="Volver">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => navigateTo('dashboard')} className="app-logo-btn" title="Ir al inicio">
            <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
            <span className="app-logo-text">FITWORK</span>
          </button>
        </div>
        <div className="app-header-actions">
          <button className="icon-btn" onClick={toggleTheme} title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil">
            <User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{(user?.full_name || user?.username || 'Atleta').split(' ')[0]}</span>
          </button>
          <button className="icon-btn danger" onClick={onLogout} title="Cerrar sesión">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={() => loadData(true)}>
        <main className="main-container" style={{ paddingBottom: 105 }}>
          {/* Cabecera limpia */}
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h1 className="page-title" style={{ margin: 0 }}>
                Resumen semanal
              </h1>
              <p className="page-subtitle" style={{ margin: '3px 0 0' }}>
                Balance de adherencia, carga e impacto físico
              </p>
            </div>
            {weekOffset < 0 && (
              <button
                type="button"
                onClick={() => changeWeek(0)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '4px 0',
                  color: 'var(--gold)',
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                Ir a hoy
              </button>
            )}
          </div>

          {/* Barra de fechas de ancho completo debajo del título */}
          <div
            className="week-nav"
            style={{
              width: '100%',
              justifyContent: 'space-between',
              padding: '10px 0 14px',
              borderTop: '1px solid var(--card-border)',
              borderBottom: '1px solid var(--card-border)',
              marginBottom: 4,
            }}
          >
            <button
              type="button"
              onClick={() => changeWeek(weekOffset - 1)}
              aria-label="Semana anterior"
              title="Semana anterior"
            >
              <ChevronLeft size={17} />
            </button>

            <div style={{ flex: 1, minWidth: 0, textAlign: 'center', padding: '0 8px' }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--white)', lineHeight: 1.25 }}>
                {weekSpanLabel}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  color: weekOffset === 0 ? 'var(--green)' : 'var(--gray-500)',
                  marginTop: 2,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: weekOffset === 0 ? 'var(--green)' : 'var(--gray-500)',
                  }}
                />
                <span>
                  {weekOffset === 0 ? 'En curso' : `Cerrada · ${summary.weekTitle.toLowerCase()}`}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => changeWeek(weekOffset + 1)}
              disabled={weekOffset >= 0}
              aria-label="Semana siguiente"
              title={weekOffset >= 0 ? 'No se puede filtrar semanas futuras' : 'Semana siguiente'}
              style={weekOffset >= 0 ? { opacity: 0.3, cursor: 'default', pointerEvents: 'none' } : undefined}
            >
              <ChevronRight size={17} />
            </button>
          </div>

          {loading ? (
            <div className="loading" style={{ padding: '48px 0' }}>
              <RotateCcw className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <div>
              {/* Bloques planos del Resumen Semanal */}
              <WeeklySummaryCard summary={summary} />

              {/* FitCoach IA: nudge plano + .card-cta + pills horizontales */}
              <div className="dash-section" style={{ padding: '18px 0' }}>
                <div
                  onClick={() => handleConsultCoach('')}
                  className="hero-ai-nudge"
                  title="Consultar con FitCoach IA"
                >
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--gold)', flexShrink: 0 }} />
                  <span style={{ flex: 1 }}>{summary.verdict.nextStep}</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleConsultCoach('')}
                  className="card-cta"
                  style={{ marginTop: 12 }}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Analizar esta semana con FitCoach IA</span>
                  <ChevronRight className="w-4 h-4" style={{ marginLeft: 'auto', color: 'var(--gray-500)' }} />
                </button>

                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    overflowX: 'auto',
                    marginTop: 10,
                    paddingBottom: 2,
                    scrollbarWidth: 'none',
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
                  {coachSuggestions.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleConsultCoach(q)}
                      className="quick-pill"
                      style={{ width: 'auto', minHeight: 36, padding: '6px 12px', fontSize: 12.5, flexShrink: 0 }}
                    >
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sesiones registradas: filas nativas .workout-row sin card envolvente */}
              <div className="dash-section no-border" style={{ padding: '18px 0 0' }}>
                <div className="dash-card-head" style={{ marginBottom: 8 }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <Calendar size={15} />
                    <span>Sesiones registradas ({weekWorkouts.length})</span>
                  </div>
                </div>

                {weekWorkouts.length === 0 ? (
                  <div className="empty" style={{ padding: '20px 0' }}>
                    <p>
                      {weekOffset === 0
                        ? 'Sin entrenamientos registrados en lo que va de semana'
                        : 'Sin entrenamientos registrados esa semana'}
                    </p>
                  </div>
                ) : (
                  <div>
                    {weekWorkouts.map((w) => {
                      const extra = isExtraWorkout(w)
                      const kcal = getWorkoutCalories(w, userWeightKg)
                      const isExpanded = expandedWorkoutId === w.id
                      const wExList = w.exercises || w.workout_exercises || []

                      return (
                        <div key={w.id} style={{ borderBottom: '1px solid var(--card-border)' }}>
                          <div
                            className="workout-row"
                            onClick={() => setExpandedWorkoutId(isExpanded ? null : w.id)}
                            style={{ borderBottom: 'none', padding: '12px 0' }}
                          >
                            <div className="workout-icon" style={extra ? { color: 'var(--gold)' } : undefined}>
                              {extra ? getActivityIcon(w.activity_type, 18) : <Trophy size={17} />}
                            </div>
                            <div className="workout-info" style={{ minWidth: 0 }}>
                              <div className="exercise-row-name">
                                {getWorkoutDisplayTitle(w, routines)}
                              </div>
                              <div className="workout-meta">
                                {formatDate(w.date)} · {formatDuration(w.duration_minutes)}
                                {w.distance_km ? ` · ${w.distance_km} km` : ''}
                                {kcal > 0 ? ` · 🔥 ${kcal} kcal` : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                              <div className="exercise-row-stats" style={{ marginRight: 0 }}>
                                {extra ? (
                                  <>
                                    <div className="workout-sets" style={{ color: 'var(--gold)' }}>{kcal > 0 ? `${kcal}` : '--'}</div>
                                    <div className="workout-excount">kcal</div>
                                  </>
                                ) : (
                                  <>
                                    <div className="workout-sets">{w.total_sets || 0}</div>
                                    <div className="workout-excount">{w.exercise_count || 0} ejerc.</div>
                                  </>
                                )}
                              </div>
                              {wExList.length > 0 && (
                                isExpanded
                                  ? <ChevronUp size={15} style={{ color: 'var(--gray-500)' }} />
                                  : <ChevronDown size={15} style={{ color: 'var(--gray-500)' }} />
                              )}
                            </div>
                          </div>

                          {isExpanded && wExList.length > 0 && (
                            <div style={{ padding: '0 0 12px 52px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                              {wExList.map((we, idx) => {
                                const sets = we.sets || we.workout_sets || []
                                const maxW = sets.reduce((m, s) => Math.max(m, parseFloat(s.weight) || 0), 0)
                                return (
                                  <div key={we.id || idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}>
                                    <span style={{ color: 'var(--gray-300)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {getExerciseName(we.exercise_id, we.exercise)}
                                    </span>
                                    <span style={{ color: 'var(--gray-500)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                                      {sets.length} series{maxW > 0 ? ` · ${maxW} kg` : ''}
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </PullToRefresh>
    </div>
  )
}
