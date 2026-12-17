'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { workoutService, formatDate, formatDuration } from '@/services/workouts'
import { routineService } from '@/services/routines'
import { exerciseService } from '@/services/exercises'
import { coachService } from '@/services/coach'
import { cacheGet, cacheSet } from '@/services/dataCache'
import PullToRefresh from '@/components/PullToRefresh'
import WeeklySummaryCard from '@/components/WeeklySummaryCard'
import ScreenSkeleton from '@/components/ScreenSkeleton'
import HealthCategoryBar from '@/components/HealthCategoryBar'
import {
  computeHealthTrends,
  HealthWeeklyAvgBarCard,
  HealthLongTermBarCard,
} from '@/components/HealthTrendCharts'
import { getActivityIcon } from '@/components/ExtraWorkoutModal'
import {
  DEFAULT_WEIGHT_KG,
  isExtraWorkout,
  getWorkoutDisplayTitle,
  getWorkoutCalories,
  decodeNotesMeta,
  formatPace,
} from '@/lib/calories'
import {
  computeWeeklySummary,
  getOffsetWeekRange,
  formatWeekSpanLabel,
  buildCoachWeeklyPrompt,
  buildWeeklyAnalysisPayload,
  getWeeklySummaryFingerprint,
} from '@/lib/weeklySummary'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Sparkles,
  Trophy,
  Dumbbell,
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

  // Retheme the shared floating bottom nav to match the Nike monochrome
  // screen while it's on screen (the nav lives outside this component's
  // tree, in app/page.jsx, so it can't inherit the .nrc-mono CSS vars).
  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

  // iOS-style large title: "Resumen semanal" starts big in the scrollable
  // content; past this threshold it's replaced by a small centered title
  // in the sticky top bar, same pattern as Dashboard/Perfil/Rutinas.
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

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

  const healthTrends = useMemo(
    () => computeHealthTrends(allWorkouts, userWeightKg),
    [allWorkouts, userWeightKg]
  )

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

  const summaryFingerprint = useMemo(() => getWeeklySummaryFingerprint(summary), [summary])
  const [aiAnalysis, setAiAnalysis] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)
  const activeFetchRef = useRef(0)

  const readCachedAnalysis = useCallback((fp) => {
    if (typeof window === 'undefined' || !fp) return null
    try {
      const key = `fitwork_weekly_ai_${user?.id || 'anon'}_${fp}`
      const raw = localStorage.getItem(key)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return parsed && parsed.summary ? parsed : null
    } catch {
      return null
    }
  }, [user?.id])

  const writeCachedAnalysis = useCallback((fp, data) => {
    if (typeof window === 'undefined' || !fp || !data) return
    try {
      const key = `fitwork_weekly_ai_${user?.id || 'anon'}_${fp}`
      localStorage.setItem(key, JSON.stringify(data))
    } catch {}
  }, [user?.id])

  const fetchWeeklyAiAnalysis = useCallback(async (force = false) => {
    if (loading) return
    const hasAnything = (summary?.metrics?.totalWorkouts || 0) > 0 || summary?.hasRoutinePlan
    if (!hasAnything) {
      setAiAnalysis(null)
      setAiLoading(false)
      return
    }

    if (!force) {
      const cached = readCachedAnalysis(summaryFingerprint)
      if (cached) {
        setAiAnalysis(cached)
        setAiLoading(false)
        return
      }
    }

    const reqId = ++activeFetchRef.current
    setAiLoading(true)
    if (!force) setAiAnalysis(null)

    try {
      const payload = buildWeeklyAnalysisPayload(summary)
      const result = await coachService.getWeeklyAnalysis(payload)
      if (activeFetchRef.current !== reqId) return
      if (result) {
        setAiAnalysis(result)
        writeCachedAnalysis(summaryFingerprint, result)
      }
    } catch {
      // Mantiene el resumen determinista si la IA no responde
    } finally {
      if (activeFetchRef.current === reqId) {
        setAiLoading(false)
      }
    }
  }, [loading, summary, summaryFingerprint, readCachedAnalysis, writeCachedAnalysis])

  useEffect(() => {
    fetchWeeklyAiAnalysis(false)
  }, [summaryFingerprint, loading]) // eslint-disable-line react-hooks/exhaustive-deps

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
        'Balance fuerza y cardio',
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

  const getExerciseCatalogEntry = (id, embeddedEx) => {
    if (embeddedEx?.name) return embeddedEx
    return exercises.find((e) => parseInt(e.id) === parseInt(id)) || null
  }

  const getExerciseName = (id, embeddedEx) => {
    return getExerciseCatalogEntry(id, embeddedEx)?.name || 'Ejercicio'
  }

  const getWorkoutMuscleGroups = (exList) => {
    if (!exList?.length) return []
    const seen = new Set()
    exList.forEach((we) => {
      const cat = getExerciseCatalogEntry(we.exercise_id, we.exercise)
      const mg = cat?.muscle_group
      if (mg) seen.add(mg)
    })
    return [...seen]
  }

  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

  const backTarget =
    previousPage && previousPage !== 'weekly_summary' && previousPage !== 'coach'
      ? previousPage
      : 'dashboard'

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      <div
        className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}
      >
        <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
          {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
        </button>
        <span className="nrc-sticky-title">Resumen semanal</span>
        <div className="nrc-top-bar-actions">
          <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      <HealthCategoryBar
        activeId="weekly_summary"
        workoutsThisWeek={weekWorkouts?.length || 0}
        consistencyScore={summary?.score || 0}
        onSelect={(targetPage) => {
          if (targetPage !== 'weekly_summary') navigateTo(targetPage)
        }}
      />

      <div className="nrc-large-title-block">
        <div className="nrc-large-title-row">
          <div>
            <h1 className="nrc-page-title">Resumen semanal</h1>
            <p className="nrc-page-subtitle">Balance de adherencia, carga e impacto físico</p>
          </div>
          {weekOffset < 0 && (
            <button type="button" onClick={() => changeWeek(0)} className="nrc-quick-link">
              Ir a hoy
            </button>
          )}
        </div>
      </div>

      <PullToRefresh onRefresh={() => loadData(true)}>
        <main className="main-container" style={{ paddingBottom: 105 }}>
          {/* Selector de semana iOS 26 (card sin bordes con botones circulares) */}
          <div
            className="dash-section"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '12px 14px',
              marginBottom: 14,
              borderRadius: 22,
            }}
          >
            <button
              type="button"
              onClick={() => changeWeek(weekOffset - 1)}
              aria-label="Semana anterior"
              title="Semana anterior"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--surface-subtle)',
                color: 'var(--white)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <ChevronLeft size={18} />
            </button>

            <div style={{ flex: 1, minWidth: 0, textAlign: 'center', padding: '0 4px' }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--white)', letterSpacing: '-0.015em', lineHeight: 1.25 }}>
                {weekSpanLabel}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 11.5,
                  fontWeight: 500,
                  color: weekOffset === 0 ? 'var(--green)' : 'var(--gray-400)',
                  marginTop: 3,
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
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--surface-subtle)',
                color: 'var(--white)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: weekOffset >= 0 ? 'default' : 'pointer',
                opacity: weekOffset >= 0 ? 0.3 : 1,
                pointerEvents: weekOffset >= 0 ? 'none' : 'auto',
                flexShrink: 0,
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {loading ? (
            <ScreenSkeleton variant="summary" />
          ) : (
            <div className="bento-stack">
              {/* Bloques Liquid Glass del Resumen Semanal */}
              <WeeklySummaryCard
                summary={summary}
                aiAnalysis={aiAnalysis}
                aiLoading={aiLoading}
                onRefreshAnalysis={() => fetchWeeklyAiAnalysis(true)}
                onOpenMuscleMap={() => navigateTo('muscle_map')}
              />

              {weekOffset === 0 && (
                <div className="health-trends-section">
                  <HealthWeeklyAvgBarCard
                    days={healthTrends.last7Days}
                    average={healthTrends.avg7Kcal}
                  />
                  <h2 className="health-trends-heading">A largo plazo</h2>
                  <HealthLongTermBarCard
                    currentLabel={healthTrends.longTerm.currentLabel}
                    previousLabel={healthTrends.longTerm.previousLabel}
                    currentValue={healthTrends.longTerm.currentValue}
                    previousValue={healthTrends.longTerm.previousValue}
                  />
                </div>
              )}

              {/* FitCoach IA: profundizar en el chat + pills horizontales */}
              <div className="dash-section">
                {!aiAnalysis && (
                  <div
                    onClick={() => handleConsultCoach('')}
                    className="hero-ai-nudge"
                    style={{ marginBottom: 12 }}
                    title="Consultar con FitCoach IA"
                  >
                    <Sparkles className="w-4 h-4" style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{summary.verdict.nextStep}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleConsultCoach('')}
                  className="card-cta"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Profundizar esta semana con FitCoach IA</span>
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

              {/* Sesiones registradas: mismo formato que Historial semanal en Entrenos */}
              <div className="dash-section no-border">
                <div className="dash-card-head" style={{ marginBottom: 12 }}>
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
                  <div className="health-hist-list">
                    {weekWorkouts.map((w, wIdx) => {
                      const extra = isExtraWorkout(w)
                      const kcal = getWorkoutCalories(w, userWeightKg)
                      const isExpanded = expandedWorkoutId === w.id
                      const wExList = w.exercises || w.workout_exercises || []
                      const dist = parseFloat(w.distance_km) || 0
                      const mins = parseInt(w.duration_minutes) || 0
                      const paceStr = dist > 0 && mins > 0 && (w.activity_type === 'running' || w.activity_type === 'walking')
                        ? formatPace(mins / dist)
                        : null
                      const speedStr = dist > 0 && mins > 0 && w.activity_type === 'cycling'
                        ? `${Math.round((dist / (mins / 60)) * 10) / 10} km/h`
                        : null
                      const sessionLabel = extra
                        ? getWorkoutDisplayTitle(w, routines)
                        : (getWorkoutMuscleGroups(wExList).join(', ') || getWorkoutDisplayTitle(w, routines))
                      const metaParts = [cap(formatDate(w.date)), `${mins} min`]
                      if (dist > 0) metaParts.push(`${dist} km`)
                      if (paceStr) metaParts.push(paceStr)
                      else if (speedStr) metaParts.push(speedStr)
                      if (kcal > 0) metaParts.push(`${kcal} kcal`)
                      const metricText = extra
                        ? (kcal > 0 ? `${kcal} kcal` : `${mins} min`)
                        : `${w.total_sets || 0} series`
                      const isLast = wIdx === weekWorkouts.length - 1

                      return (
                        <div key={w.id}>
                          <div
                            className="health-hist-row"
                            onClick={() => wExList.length > 0 && setExpandedWorkoutId(isExpanded ? null : w.id)}
                            style={{
                              cursor: wExList.length > 0 ? 'pointer' : 'default',
                              borderBottom: (isLast && !isExpanded) ? 'none' : undefined,
                            }}
                          >
                            <span className={`health-hist-icon-circle${extra ? ' is-extra' : ''}`}>
                              {extra ? getActivityIcon(w.activity_type, 19) : <Dumbbell size={19} strokeWidth={2.1} />}
                            </span>
                            <div className="health-hist-body">
                              <div className="health-hist-top">
                                <span className="health-hist-title">{sessionLabel}</span>
                                <span className="health-hist-metric">{metricText}</span>
                              </div>
                              <div className="health-hist-sub">{metaParts.join(' · ')}</div>
                            </div>
                            {wExList.length > 0 && (
                              isExpanded
                                ? <ChevronUp size={16} style={{ color: 'var(--gray-500)', flexShrink: 0 }} />
                                : <ChevronDown size={16} style={{ color: 'var(--gray-500)', flexShrink: 0 }} />
                            )}
                          </div>

                          {isExpanded && wExList.length > 0 && (
                            <div style={{ padding: '4px 4px 12px 55px', display: 'flex', flexDirection: 'column', gap: 6, borderBottom: isLast ? 'none' : '1px solid var(--separator)' }}>
                              {wExList.map((we, idx) => {
                                const sets = we.sets || we.workout_sets || []
                                const catEx = getExerciseCatalogEntry(we.exercise_id, we.exercise)
                                const isCardioEx = catEx?.muscle_group === 'Cardio'
                                const cardioMins = isCardioEx
                                  ? sets.reduce((sum, s) => sum + (s.duration_seconds ? Math.round(parseInt(s.duration_seconds) / 60) : (parseInt(s.reps) || 0)), 0)
                                  : 0
                                const maxW = sets.reduce((m, s) => Math.max(m, parseFloat(s.weight) || 0), 0)
                                return (
                                  <div key={we.id || idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}>
                                    <span style={{ color: 'var(--gray-300)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {getExerciseName(we.exercise_id, we.exercise)}
                                    </span>
                                    <span style={{ color: isCardioEx ? 'var(--gold)' : 'var(--gray-500)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                                      {isCardioEx
                                        ? `${cardioMins} min`
                                        : `${sets.length} series${maxW > 0 ? ` · ${maxW} kg` : ''}`}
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
